package com.autobusiness.domain.service;

import com.autobusiness.domain.model.*;
import com.autobusiness.domain.repository.*;
import com.autobusiness.events.EventPublisher;
import com.autobusiness.events.SaleCreatedEvent;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class PosService {

    private final SaleRepository saleRepo;
    private final ProductRepository productRepo;
    private final BranchRepository branchRepo;
    private final UserRepository userRepo;
    private final BusinessRepository businessRepo;
    private final CashRegisterSessionRepository sessionRepo;
    private final CategoryRepository categoryRepo;
    private final EventPublisher eventPublisher;

    private static final ObjectMapper MAPPER = new ObjectMapper();

    // Zona horaria del negocio para "el día" del corte (antes se usaba UTC y el
    // día empezaba a las 6 pm de la tarde anterior, hora del centro de México)
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Mexico_City");

    /** Presentación de venta de un producto: ej. "Paquete" con 50 piezas a $120 */
    public record VariantInfo(String name, BigDecimal multiplier, BigDecimal priceOverride) {}

    /**
     * quantity es BigDecimal para soportar kg decimales (ej: 1.750).
     * variantName es opcional ("Costal 50kg").
     * saleMode indica cómo se cobró: "UNIT" o "WEIGHT".
     */
    public record CartItemRequest(
            UUID productId,
            BigDecimal quantity,
            String variantName,
            String saleMode,
            // Sólo para ítems libres (productId == null): nombre y precio que
            // el cajero escribe a mano, ej. "Copias color" a $3.00
            String customName,
            BigDecimal customPrice,
            // Categoría elegida a mano para el ítem libre (opcional)
            UUID customCategoryId
    ) {}

    public record CheckoutRequest(
            UUID businessId,
            UUID branchId,
            UUID cashierId,
            List<CartItemRequest> items,
            String paymentMethod,
            BigDecimal cashReceived,
            BigDecimal discountAmount
    ) {}

    @Transactional
    public Sale checkout(CheckoutRequest req) {
        Business business = businessRepo.findById(req.businessId())
                .orElseThrow(() -> new IllegalArgumentException("Negocio no encontrado"));
        Branch branch = branchRepo.findById(req.branchId())
                .orElseThrow(() -> new IllegalArgumentException("Sucursal no encontrada"));
        User cashier = req.cashierId() != null
                ? userRepo.findById(req.cashierId()).orElse(null)
                : null;

        Sale sale = Sale.builder()
                .business(business)
                .branch(branch)
                .cashier(cashier)
                .paymentMethod(req.paymentMethod())
                .build();

        BigDecimal subtotal = BigDecimal.ZERO;

        for (CartItemRequest item : req.items()) {
            BigDecimal qty = item.quantity() != null ? item.quantity() : BigDecimal.ONE;

            // Ítem libre (sin producto de inventario): nombre y precio a mano
            if (item.productId() == null) {
                if (qty.compareTo(BigDecimal.ZERO) <= 0)
                    throw new IllegalArgumentException("Cantidad inválida");
                String name = (item.customName() != null && !item.customName().isBlank())
                        ? item.customName().trim() : "Producto libre";
                BigDecimal unitPrice = item.customPrice() != null ? item.customPrice() : BigDecimal.ZERO;
                if (unitPrice.compareTo(BigDecimal.ZERO) < 0)
                    throw new IllegalArgumentException("Precio inválido para " + name);
                BigDecimal itemSubtotal = unitPrice.multiply(qty).setScale(2, RoundingMode.HALF_UP);

                Category customCategory = item.customCategoryId() != null
                        ? categoryRepo.findById(item.customCategoryId()).orElse(null)
                        : null;

                sale.getItems().add(SaleItem.builder()
                        .sale(sale)
                        .product(null)
                        .customName(name)
                        .category(customCategory)
                        .quantity(qty)
                        .unitPrice(unitPrice)
                        .unitCost(BigDecimal.ZERO)
                        .subtotal(itemSubtotal)
                        .build());

                subtotal = subtotal.add(itemSubtotal);
                continue;
            }

            Product product = productRepo.findById(item.productId())
                    .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado: " + item.productId()));

            if (qty.compareTo(BigDecimal.ZERO) <= 0)
                throw new IllegalArgumentException("Cantidad inválida para " + product.getName());

            // Presentación (paquete/block/caja): cada unidad vendida descuenta
            // "multiplier" piezas del inventario. Sin presentación = 1 pieza.
            VariantInfo variant = findVariant(product, item.variantName());
            BigDecimal piecesPerUnit = (variant != null && variant.multiplier() != null
                    && variant.multiplier().compareTo(BigDecimal.ZERO) > 0)
                    ? variant.multiplier() : BigDecimal.ONE;
            BigDecimal stockToDeduct = qty.multiply(piecesPerUnit);

            // Verificar stock disponible
            if (product.getStock().compareTo(stockToDeduct) < 0) {
                throw new IllegalStateException(
                    product.getStock().compareTo(BigDecimal.ZERO) == 0
                        ? product.getName() + " está agotado"
                        : "Solo quedan " + fmtQty(product.getStock(), product.getBaseUnit())
                          + " de " + product.getName()
                          + (variant != null ? " (no alcanza para " + qty.stripTrailingZeros().toPlainString()
                              + " " + variant.name() + ")" : "")
                );
            }

            // Precio: variante > pricePerKg (WEIGHT) > price estándar
            BigDecimal unitPrice = resolveUnitPrice(product, item.variantName(), item.saleMode());
            BigDecimal itemSubtotal = unitPrice.multiply(qty).setScale(2, RoundingMode.HALF_UP);
            BigDecimal pieceCost = product.getCost() != null ? product.getCost() : BigDecimal.ZERO;

            sale.getItems().add(SaleItem.builder()
                    .sale(sale)
                    .product(product)
                    .quantity(qty)
                    .unitPrice(unitPrice)
                    // Costo de la presentación completa para que la ganancia sea real
                    .unitCost(pieceCost.multiply(piecesPerUnit).setScale(2, RoundingMode.HALF_UP))
                    .subtotal(itemSubtotal)
                    .variantName(variant != null ? variant.name() : null)
                    .build());

            product.setStock(product.getStock().subtract(stockToDeduct));
            productRepo.save(product);
            subtotal = subtotal.add(itemSubtotal);
        }

        BigDecimal discount = req.discountAmount() != null ? req.discountAmount() : BigDecimal.ZERO;
        if (discount.compareTo(BigDecimal.ZERO) < 0) discount = BigDecimal.ZERO;
        if (discount.compareTo(subtotal) > 0) discount = subtotal;
        BigDecimal total = subtotal.subtract(discount);

        sale.setSubtotal(subtotal);
        sale.setDiscount(discount);
        sale.setTotal(total);

        if ("cash".equals(req.paymentMethod()) && req.cashReceived() != null) {
            sale.setCashReceived(req.cashReceived());
            sale.setChangeGiven(req.cashReceived().subtract(total));
        }

        Sale saved = saleRepo.save(sale);
        log.info("sale.created id={} business={} total={}", saved.getId(), req.businessId(), saved.getTotal());
        eventPublisher.publish(new SaleCreatedEvent(saved));
        return saved;
    }

    /**
     * Precio prioritario: priceOverride de variante > multiplier*base > pricePerKg > price
     */
    private BigDecimal resolveUnitPrice(Product product, String variantName, String saleMode) {
        VariantInfo v = findVariant(product, variantName);
        if (v != null) {
            if (v.priceOverride() != null) return v.priceOverride();
            if (v.multiplier() != null) {
                BigDecimal base = (isMeasuredMode(saleMode) && product.getPricePerKg() != null)
                        ? product.getPricePerKg() : product.getPrice();
                return base.multiply(v.multiplier()).setScale(2, RoundingMode.HALF_UP);
            }
        }

        if (isMeasuredMode(saleMode) && product.getPricePerKg() != null) {
            return product.getPricePerKg();
        }
        return product.getPrice();
    }

    /**
     * Busca la presentación por nombre. Acepta el formato JSON
     * [{"name":"Paquete","multiplier":50,"priceOverride":120}] y también el
     * formato de texto viejo "Paquete:50:120,Caja:500".
     */
    public static VariantInfo findVariant(Product product, String variantName) {
        if (variantName == null || variantName.isBlank()) return null;
        for (VariantInfo v : parseVariants(product.getVariants())) {
            if (variantName.trim().equalsIgnoreCase(v.name())) return v;
        }
        return null;
    }

    public static List<VariantInfo> parseVariants(String raw) {
        List<VariantInfo> out = new ArrayList<>();
        if (raw == null || raw.isBlank()) return out;
        String txt = raw.trim();
        if (txt.startsWith("[")) {
            try {
                List<Map<String, Object>> list = MAPPER.readValue(txt, new TypeReference<>() {});
                for (Map<String, Object> m : list) {
                    Object n = m.get("name");
                    if (n == null || n.toString().isBlank()) continue;
                    out.add(new VariantInfo(n.toString().trim(), toDecimal(m.get("multiplier")),
                            toDecimal(m.get("priceOverride"))));
                }
            } catch (Exception e) {
                log.warn("Error parsing variants JSON: {}", e.getMessage());
            }
            return out;
        }
        for (String part : txt.split(",")) {
            String[] t = part.trim().split(":");
            if (t.length < 2 || t[0].isBlank()) continue;
            out.add(new VariantInfo(t[0].trim(), toDecimal(t[1]), t.length >= 3 ? toDecimal(t[2]) : null));
        }
        return out;
    }

    private static BigDecimal toDecimal(Object o) {
        if (o == null) return null;
        try {
            String str = o.toString().trim();
            return str.isEmpty() || "null".equals(str) ? null : new BigDecimal(str);
        } catch (Exception e) {
            return null;
        }
    }

    // "WEIGHT" y "MIXED" cobran por pricePerKg (kg, m, L…) cuando el ítem se vende
    // en su unidad de medida; MIXED también permite cobrar por pieza (price) según el caso de uso.
    private boolean isMeasuredMode(String saleMode) {
        return "WEIGHT".equals(saleMode) || "MIXED".equals(saleMode);
    }

    private String fmtQty(BigDecimal qty, String unit) {
        if (qty == null) return "0";
        String num = qty.stripTrailingZeros().toPlainString();
        return (unit != null && !"unit".equals(unit)) ? num + " " + unit : num;
    }

    public List<Product> searchProducts(UUID businessId, String query) {
        if (query == null || query.isBlank()) {
            return productRepo.findByBusinessIdAndIsActiveTrue(businessId);
        }
        return productRepo.search(businessId, query);
    }

    /** Top 15 productos más vendidos en los últimos 7 días, en orden de ranking */
    public List<Map<String, Object>> getTopProducts(UUID businessId) {
        Instant from = Instant.now().minus(7, ChronoUnit.DAYS);
        Instant to   = Instant.now();
        List<Object[]> rows = saleRepo.topProductsByRevenue(businessId, from, to);
        List<UUID> topIds = rows.stream().limit(15).map(r -> (UUID) r[0]).toList();
        if (topIds.isEmpty()) return List.of();

        // findAllById no respeta el orden pedido: reordenar según el ranking de ventas
        Map<UUID, Product> found = new java.util.HashMap<>();
        productRepo.findAllById(topIds).forEach(p -> { if (p.isActive()) found.put(p.getId(), p); });

        return topIds.stream()
                .map(found::get)
                .filter(p -> p != null)
                .map(p -> {
                    Map<String, Object> m = new java.util.LinkedHashMap<>();
                    m.put("id",         p.getId());
                    m.put("name",       p.getName());
                    m.put("price",      p.getPrice());
                    m.put("stock",      p.getStock());
                    m.put("saleMode",   p.getSaleMode());
                    m.put("baseUnit",   p.getBaseUnit());
                    m.put("pricePerKg", p.getPricePerKg());
                    m.put("variants",   p.getVariants());
                    return m;
                }).toList();
    }

    // ── Corte de caja ────────────────────────────────────────────────────────
    private Instant startOfBusinessDay() {
        return LocalDate.now(BUSINESS_ZONE).atStartOfDay(BUSINESS_ZONE).toInstant();
    }

    /** Ventas del día agrupadas por categoría, de mayor a menor venta */
    private List<Map<String, Object>> salesByCategory(UUID businessId, Instant from, Instant to) {
        List<Object[]> rows = saleRepo.earningsByCategoryBetween(businessId, from, to);
        Set<UUID> ids = new HashSet<>();
        for (Object[] r : rows) if (r[0] != null) ids.add((UUID) r[0]);
        Map<UUID, Category> cats = new HashMap<>();
        categoryRepo.findAllById(ids).forEach(c -> cats.put(c.getId(), c));

        List<Map<String, Object>> out = new ArrayList<>();
        for (Object[] r : rows) {
            UUID id = (UUID) r[0];
            Category c = id != null ? cats.get(id) : null;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("categoryId", id);
            m.put("name",    c != null ? c.getName() : "Sin categoría");
            m.put("color",   c != null && c.getColor() != null ? c.getColor() : "#94a3b8");
            m.put("revenue", r[1] != null ? r[1] : BigDecimal.ZERO);
            m.put("profit",  r[2] != null ? r[2] : BigDecimal.ZERO);
            out.add(m);
        }
        out.sort((a, b) -> ((BigDecimal) b.get("revenue")).compareTo((BigDecimal) a.get("revenue")));
        return out;
    }

    public Map<String, Object> getTodaySummary(UUID businessId) {
        Instant from = startOfBusinessDay();
        Instant to   = Instant.now();

        BigDecimal totalRevenue = Objects.requireNonNullElse(
                saleRepo.sumByBusinessAndPeriod(businessId, from, to), BigDecimal.ZERO);
        long count = saleRepo.countByBusinessAndPeriod(businessId, from, to);

        Map<String, BigDecimal> byMethod = new HashMap<>();
        for (Object[] row : saleRepo.sumByPaymentMethodAndPeriod(businessId, from, to)) {
            byMethod.put(row[0].toString(), (BigDecimal) row[1]);
        }

        BigDecimal avgTicket = count > 0
                ? totalRevenue.divide(BigDecimal.valueOf(count), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        List<CashRegisterSession> history = sessionRepo.findTop10ByBusinessIdOrderByClosedAtDesc(businessId);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("from",             from.toString());
        res.put("totalRevenue",     totalRevenue);
        res.put("transactionCount", count);
        res.put("avgTicket",        avgTicket);
        res.put("cash",             byMethod.getOrDefault("cash",     BigDecimal.ZERO));
        res.put("card",             byMethod.getOrDefault("card",     BigDecimal.ZERO));
        res.put("transfer",         byMethod.getOrDefault("transfer", BigDecimal.ZERO));
        res.put("mp",               byMethod.getOrDefault("mp",       BigDecimal.ZERO));
        res.put("byCategory",       salesByCategory(businessId, from, to));
        res.put("history",          history.stream().map(s -> {
                Map<String, Object> h = new LinkedHashMap<>();
                h.put("id",           s.getId());
                h.put("closedAt",     s.getClosedAt().toString());
                h.put("total",        s.getTotalRevenue());
                h.put("transactions", s.getTransactionCount());
                h.put("cash",         Objects.requireNonNullElse(s.getTotalCash(),     BigDecimal.ZERO));
                h.put("card",         Objects.requireNonNullElse(s.getTotalCard(),     BigDecimal.ZERO));
                h.put("transfer",     Objects.requireNonNullElse(s.getTotalTransfer(), BigDecimal.ZERO));
                h.put("mp",           Objects.requireNonNullElse(s.getTotalMp(),       BigDecimal.ZERO));
                return h;
        }).toList());
        return res;
    }

    @Transactional
    public Map<String, Object> closeRegister(UUID businessId, UUID cashierId, String notes) {
        Instant from = startOfBusinessDay();
        Instant to   = Instant.now();

        BigDecimal totalRevenue = Objects.requireNonNullElse(
                saleRepo.sumByBusinessAndPeriod(businessId, from, to), BigDecimal.ZERO);
        long count = saleRepo.countByBusinessAndPeriod(businessId, from, to);

        Map<String, BigDecimal> byMethod = new HashMap<>();
        for (Object[] row : saleRepo.sumByPaymentMethodAndPeriod(businessId, from, to)) {
            byMethod.put(row[0].toString(), (BigDecimal) row[1]);
        }

        Business business = businessRepo.findById(businessId).orElseThrow();
        User cashier = cashierId != null ? userRepo.findById(cashierId).orElse(null) : null;

        CashRegisterSession session = CashRegisterSession.builder()
                .business(business)
                .cashier(cashier)
                .openedAt(from)
                .closedAt(to)
                .totalCash(     byMethod.getOrDefault("cash",     BigDecimal.ZERO))
                .totalCard(     byMethod.getOrDefault("card",     BigDecimal.ZERO))
                .totalTransfer( byMethod.getOrDefault("transfer", BigDecimal.ZERO))
                .totalMp(       byMethod.getOrDefault("mp",       BigDecimal.ZERO))
                .totalRevenue(  totalRevenue)
                .transactionCount((int) count)
                .notes(notes)
                .status("CLOSED")
                .build();

        sessionRepo.save(session);
        log.info("corte.closed business={} total={} transactions={}", businessId, totalRevenue, count);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("saved",            true);
        res.put("totalRevenue",     totalRevenue);
        res.put("transactionCount", count);
        res.put("cash",             byMethod.getOrDefault("cash",     BigDecimal.ZERO));
        res.put("card",             byMethod.getOrDefault("card",     BigDecimal.ZERO));
        res.put("transfer",         byMethod.getOrDefault("transfer", BigDecimal.ZERO));
        res.put("mp",               byMethod.getOrDefault("mp",       BigDecimal.ZERO));
        res.put("byCategory",       salesByCategory(businessId, from, to));
        return res;
    }
}
