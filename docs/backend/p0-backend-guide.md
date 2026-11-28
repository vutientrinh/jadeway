# Backend guide — finish P0 (payment flow MVP) by hand

> Written by the Lead on 2026-11-10 after reading every file in `backend/src`.
> Goal for today: the roadmap's **P0 demo** on the real backend —
> *create order → payment → watch PENDING → PROCESSING → COMPLETED/FAILED live*, plus the API shape
> the web admin already uses on its mock (`frontend/src/api/types.ts`).
> Covers board tasks **TASK-006** (executor), **TASK-002** (API gaps), **TASK-008** (status history),
> **TASK-009** (dashboard summary), **TASK-010** (outbox monitor).

Each step has: **why → code → check**. Do the steps in order; every step leaves the app runnable.
Package root below is `com.example.payment` → path `backend/src/main/java/com/example/payment/`.

---

## Part A — What you already built (inventory)

| Area | What exists | State |
| --- | --- | --- |
| Build | Java 21, Boot 4.1, JPA, Kafka, WebMVC, Validation, Actuator, Lombok, Spotless | ✅ compiles. ⚠ `spotless:check` fails (unformatted files) |
| Local stack | `docker-compose.yml`: Postgres 17, Kafka 4.4 KRaft, `kafka-init`, app on `:8081` | ⚠ `kafka-init` command likely never creates the topic (see Step 7.4) |
| Shared | `BaseEntity` (id, createdAt, updatedAt, isActive soft delete), `ConflictException`, `ResourceNotFoundException`, `EventEnvelope<T>` | ✅ |
| Errors | `ApiExceptionHandler` → ProblemDetail for 404/409/400 + `fieldErrors` | ✅ partial (no 500 safety net, no enum/sort errors) |
| Customer | CRUD `/customers`, soft delete, normalized unique email | ✅ no pagination |
| Product | CRUD `/product` (singular), positive `unitPrice` | ✅ path must become `/products`; no pagination |
| Order | CRUD `/orders`, items snapshot price, `orderAmount = Σ price×qty`, locked after payment | ✅ `POST` returns no body; ⚠ `currency` is `BigDecimal` (bug) |
| Payment | `POST /payments` (payment PENDING + order PAYMENT_PROCESSING + outbox row in one tx), `PATCH /payments/{id}/status` with state machine | ✅ state machine lives in the service, not the domain; response too thin |
| Outbox | `OutboxEventEntity`, claim with `FOR UPDATE SKIP LOCKED` + lease, backoff + jitter, `acks=all`, idempotent producer, headers `eventId`/`eventType` | ✅ solid |
| Inbox | `ConsumedEventEntity` (unique `consumer_name + event_id`) | ⚠ repos are empty classes; duplicate class in `inbox/domain` |
| Executor | `PaymentRequestedConsumer`, `PaymentExecutionService(Impl)`, `ExecutePaymentCommand`, `PaymentProvider` (interface), `PaymentProviderResult`, `StubPaymentProvider` | ❌ empty shells; consumer has no `@Component` and no method |
| Notification | `NotificationStatus` enum only | ❌ (not needed for P0) |
| Tests | `PaymentServiceImplTest`, `OutboxEventEntityTest`, `OutboxEventPublisherTest`, `contextLoads` | ✅ unit; `contextLoads` needs Postgres running |

### Problems found while reading (fixed in the steps below)

1. **Startup blocker (very likely):** Spring Boot 4 auto-configures **Jackson 3** (`tools.jackson.databind.json.JsonMapper`).
   `PaymentServiceImpl` injects the **Jackson 2** `com.fasterxml.jackson.databind.ObjectMapper` → no such bean →
   the app fails to start. → Step 0.3
2. `application.properties` has no datasource settings, so the app can only run inside Compose. → Step 0.2
3. Several property lines end with a trailing space (`...:false} `). In `.properties` files that space can end up
   in the value. Remove it. → Step 0.2
4. `OrderEntity.currency` is `BigDecimal`; money columns have no precision (Hibernate default is `numeric(38,2)`,
   the rule is `NUMERIC(19,4)`). → Step 1
5. State machine is in `PaymentServiceImpl`, so the executor would have to duplicate it. → Step 2
6. `target/classes` contains a stale `analytics` package → always build with `clean` once.

---

## Part B — Step by step

### Step 0 — Baseline: make it start (≈30 min)

#### 0.1 Start only the infrastructure in Docker, run the app from IDE/terminal

```powershell
cd backend
docker compose up -d payment-postgres kafka
```

Running the app outside Docker gives you fast restarts and a debugger.

#### 0.2 `application.properties` — local defaults

Add at the top (keep the rest), and **delete trailing spaces** on the `payment.executor.enabled`,
`spring.kafka.consumer.*` lines:

```properties
spring.application.name=payment

# --- Database (Compose overrides these with env vars) ---
spring.datasource.url=${SPRING_DATASOURCE_URL:jdbc:postgresql://localhost:5432/payment}
spring.datasource.username=${SPRING_DATASOURCE_USERNAME:payment}
spring.datasource.password=${SPRING_DATASOURCE_PASSWORD:payment}
spring.jpa.hibernate.ddl-auto=${SPRING_JPA_HIBERNATE_DDL_AUTO:update}
# Never lazy-load in the controller/JSON layer: map entities to views inside the service transaction.
spring.jpa.open-in-view=false
# Store and read timestamps as UTC (we keep LocalDateTime but its meaning is "UTC").
spring.jpa.properties.hibernate.jdbc.time_zone=UTC
# Loads lazy collections (order items) in batches instead of one query per order (N+1).
spring.jpa.properties.hibernate.default_batch_fetch_size=50

# --- Paging ---
spring.data.web.pageable.max-page-size=100

# --- Stub provider (Step 5) ---
payment.provider.stub.latency=1500ms
payment.provider.stub.decline-above=50000000
```

**Why:** `${ENV:default}` means "use the env var if set, otherwise the default". Compose already
sets `SPRING_DATASOURCE_URL` etc., so Docker keeps working.

#### 0.3 Fix the Jackson 2 vs 3 mismatch

`pom.xml`: **delete** this dependency (Boot 4 brings Jackson 3 via the web starter):

```xml
<dependency>
    <groupId>com.fasterxml.jackson.core</groupId>
    <artifactId>jackson-databind</artifactId>
</dependency>
```

In `PaymentServiceImpl` swap the imports and the field type (full new version of this class comes in Step 3):

```java
import tools.jackson.databind.json.JsonMapper;   // was com.fasterxml.jackson.databind.ObjectMapper
...
private final JsonMapper jsonMapper;
```

Jackson 3 exceptions are **unchecked** (`tools.jackson.core.JacksonException`), so the `try/catch
JsonProcessingException` goes away. Annotations (`@JsonFormat`, `@JsonProperty`) keep their old package
`com.fasterxml.jackson.annotation` — that is normal in Jackson 3.

In `PaymentServiceImplTest`: `import tools.jackson.databind.JsonNode;`,
`import tools.jackson.databind.json.JsonMapper;`, `private final JsonMapper jsonMapper = JsonMapper.builder().build();`,
and replace `.asText()` with `.asString()` (renamed in Jackson 3).

#### 0.4 Use UTC for the whole JVM

`PaymentApplication.java`:

```java
public static void main(String[] args) {
  TimeZone.setDefault(TimeZone.getTimeZone("UTC")); // LocalDateTime.now() == UTC wall clock
  SpringApplication.run(PaymentApplication.class, args);
}
```

**Why:** `BaseEntity` and the outbox use `LocalDateTime` (no zone). The TASK-002 report flagged
this. Making the JVM UTC gives every stored value one meaning, and the API can safely
output `...Z` instants. (Switching to `Instant` everywhere is cleaner. Do it together with Flyway in P1.)

#### ✔ Check 0

```powershell
.\mvnw.cmd clean spotless:apply
$env:SERVER_PORT="8081"; .\mvnw.cmd spring-boot:run
# other terminal:
Invoke-RestMethod http://localhost:8081/actuator/health   # status: UP
```

`8081` because the frontend's Vite proxy targets `http://localhost:8081`.

---

### Step 1 — Domain cleanup: money columns, currency, a domain exception (≈20 min)

#### 1.1 `shared/domain/BusinessRuleException.java` (new)

```java
package com.example.payment.shared.domain;

/** A domain rule was violated (e.g. invalid state transition). Mapped to HTTP 409. */
public class BusinessRuleException extends RuntimeException {
  public BusinessRuleException(String message) {
    super(message);
  }
}
```

**Why:** the domain (entities) must not depend on `shared.application.ConflictException`
(arrows point *into* domain: `api → application → domain ← infrastructure`).

#### 1.2 Money columns → `NUMERIC(19,4)`

`ProductEntity`:

```java
@Column(nullable = false)
private String productName;

@Column(columnDefinition = "TEXT")
private String productDescription;

@Column(nullable = false, precision = 19, scale = 4)
private BigDecimal unitPrice;
```

`OrderItemEntity`: `@Column(nullable = false) private Long quantity;` and
`@Column(nullable = false, precision = 19, scale = 4) private BigDecimal price;`

`OrderEntity`:

```java
@Column(nullable = false, length = 64)
private String orderCode;

@Enumerated(EnumType.STRING)
@Column(nullable = false, length = 32)
private OrderStatus orderStatus;

@Column(nullable = false, precision = 19, scale = 4)
private BigDecimal orderAmount;

@Column(nullable = false, length = 3)
private String currency = "VND"; // ISO-4217; single currency until P5 (was BigDecimal = bug)
```

#### 1.3 Reset the local database

`ddl-auto=update` adds columns but **never changes a column type**, so `currency numeric → varchar`
would break. Local data is throwaway:

```powershell
docker compose down -v        # -v deletes the postgres + kafka volumes
docker compose up -d payment-postgres kafka
```

(From P1 on we use Flyway, and schema changes become versioned SQL files instead of resets.)

---

### Step 2 — Put the payment state machine in the domain + status history (TASK-008) (≈45 min)

**Why:** two callers change payment status now: the manual `PATCH` endpoint and the executor.
If the rule lives in the entity, neither caller can bypass it. Each change also writes a history row, which is the
"timeline" in the payment detail screen.

#### 2.1 `payment/domain/PaymentStatus.java`

```java
package com.example.payment.payment.domain;

import com.example.payment.order.domain.OrderStatus;

public enum PaymentStatus {
  PENDING,
  PROCESSING,
  COMPLETED,
  FAILED,
  REFUNDED;

  public boolean canTransitionTo(PaymentStatus next) {
    return switch (this) {
      case PENDING -> next == PROCESSING || next == FAILED;
      case PROCESSING -> next == COMPLETED || next == FAILED;
      case COMPLETED -> next == REFUNDED;
      case FAILED, REFUNDED -> false;
    };
  }

  /** The executor only works on payments that are still in flight. */
  public boolean isInFlight() {
    return this == PENDING || this == PROCESSING;
  }

  public OrderStatus toOrderStatus() {
    return switch (this) {
      case PENDING, PROCESSING -> OrderStatus.PAYMENT_PROCESSING;
      case COMPLETED -> OrderStatus.PAID;
      case FAILED -> OrderStatus.PAYMENT_FAILED;
      case REFUNDED -> OrderStatus.REFUNDED;
    };
  }
}
```

#### 2.2 `payment/domain/StatusChangeSource.java` (new)

```java
package com.example.payment.payment.domain;

public enum StatusChangeSource {
  SYSTEM, // executor / provider
  MANUAL // operator via PATCH /payments/{id}/status
}
```

#### 2.3 `payment/domain/PaymentStatusHistoryEntity.java` (new)

```java
package com.example.payment.payment.domain;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Append-only: never updated, never soft-deleted, so it does not extend BaseEntity. */
@Entity
@Table(
    name = "payment_status_history",
    indexes = @Index(name = "idx_payment_status_history_payment", columnList = "payment_id, changed_at"))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PaymentStatusHistoryEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "payment_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_payment_status_history_payment"))
  private PaymentEntity payment;

  @Enumerated(EnumType.STRING)
  @Column(name = "from_status", length = 32)
  private PaymentStatus fromStatus; // null for the first row

  @Enumerated(EnumType.STRING)
  @Column(name = "to_status", nullable = false, length = 32)
  private PaymentStatus toStatus;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  private StatusChangeSource source;

  @Column(length = 255)
  private String note;

  @Column(name = "changed_at", nullable = false)
  private LocalDateTime changedAt;

  static PaymentStatusHistoryEntity of(
      PaymentEntity payment,
      PaymentStatus from,
      PaymentStatus to,
      StatusChangeSource source,
      String note) {
    PaymentStatusHistoryEntity row = new PaymentStatusHistoryEntity();
    row.payment = payment;
    row.fromStatus = from;
    row.toStatus = to;
    row.source = source;
    row.note = note;
    row.changedAt = LocalDateTime.now();
    return row;
  }
}
```

#### 2.4 `payment/domain/PaymentEntity.java` (replace)

```java
package com.example.payment.payment.domain;

import com.example.payment.order.domain.OrderEntity;
import com.example.payment.order.domain.OrderStatus;
import com.example.payment.shared.domain.BaseEntity;
import com.example.payment.shared.domain.BusinessRuleException;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "payments")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED) // JPA only; use PaymentEntity.request(...)
public class PaymentEntity extends BaseEntity {

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 32)
  private PaymentMethod paymentMethod;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 32)
  private PaymentStatus paymentStatus;

  /** Snapshot of the order amount at request time: the amount we actually charge. */
  @Column(nullable = false, precision = 19, scale = 4)
  private BigDecimal amount;

  @Column(nullable = false, length = 3)
  private String currency;

  @Column(name = "provider_reference", length = 64)
  private String providerReference;

  @Column(name = "failure_reason", length = 255)
  private String failureReason;

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "order_id",
      nullable = false,
      unique = true,
      foreignKey = @ForeignKey(name = "fk_payments_order"))
  private OrderEntity order;

  @OneToMany(mappedBy = "payment", cascade = CascadeType.PERSIST)
  @OrderBy("changedAt ASC, id ASC")
  private List<PaymentStatusHistoryEntity> statusHistory = new ArrayList<>();

  /** Factory: the only way to create a payment. */
  public static PaymentEntity request(OrderEntity order, PaymentMethod method) {
    if (order.getOrderStatus() != OrderStatus.PENDING) {
      throw new BusinessRuleException("Payment can only be created for a pending order");
    }
    PaymentEntity payment = new PaymentEntity();
    payment.order = order;
    payment.paymentMethod = method;
    payment.amount = order.getOrderAmount();
    payment.currency = order.getCurrency();
    payment.paymentStatus = PaymentStatus.PENDING;
    payment.statusHistory.add(
        PaymentStatusHistoryEntity.of(
            payment, null, PaymentStatus.PENDING, StatusChangeSource.SYSTEM, "Payment requested"));
    order.setOrderStatus(PaymentStatus.PENDING.toOrderStatus());
    return payment;
  }

  /** The ONLY place a status changes. Writes history and mirrors the order status. */
  public void transitionTo(PaymentStatus next, StatusChangeSource source, String note) {
    if (!paymentStatus.canTransitionTo(next)) {
      throw new BusinessRuleException(
          "Payment status cannot transition from " + paymentStatus + " to " + next);
    }
    statusHistory.add(PaymentStatusHistoryEntity.of(this, paymentStatus, next, source, note));
    paymentStatus = next;
    order.setOrderStatus(next.toOrderStatus());
  }

  public void markCompleted(String providerReference) {
    transitionTo(PaymentStatus.COMPLETED, StatusChangeSource.SYSTEM, "Provider approved");
    this.providerReference = providerReference;
  }

  public void markFailed(String reason) {
    transitionTo(PaymentStatus.FAILED, StatusChangeSource.SYSTEM, reason);
    this.failureReason = reason;
  }
}
```

**Key ideas**
- `@Setter` is gone. Nobody can write `payment.setPaymentStatus(...)` and skip the rules.
- `cascade = PERSIST`: adding a history row to a managed payment is enough. Hibernate inserts it on
  flush, so you need no extra repository.
- `amount`/`currency` are copied (snapshot) so the payment never changes if the order changes later.

---

### Step 3 — Refactor `PaymentServiceImpl` onto the domain (≈30 min)

#### 3.1 Repository port `payment/application/PaymentRepository.java`

```java
package com.example.payment.payment.application;

import com.example.payment.payment.application.dto.DailyPaymentTotal;
import com.example.payment.payment.application.dto.PaymentStatusTotal;
import com.example.payment.payment.domain.PaymentEntity;
import com.example.payment.payment.domain.PaymentStatus;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface PaymentRepository {
  Optional<PaymentEntity> findById(Long id);

  /** SELECT ... FOR UPDATE: serializes the executor and manual PATCH on the same payment. */
  Optional<PaymentEntity> findByIdForUpdate(Long id);

  Page<PaymentEntity> search(PaymentStatus status, Long orderId, Pageable pageable);

  List<PaymentStatusTotal> totalsByStatus(LocalDateTime from, LocalDateTime to);

  List<DailyPaymentTotal> dailyTotals(LocalDateTime from, LocalDateTime to);

  PaymentEntity save(PaymentEntity paymentEntity);

  boolean existsByOrderId(Long orderId);
}
```

> We use Spring Data's `Page`/`Pageable` in the port. Strict hexagonal style would use our own types,
> but this is a pragmatic trade-off: `spring-data-commons` is not JPA.

#### 3.2 DTOs for the summary — `payment/application/dto/`

```java
public record PaymentStatusTotal(PaymentStatus status, Long count, BigDecimal amount) {}
public record DailyPaymentTotal(LocalDate date, Long count, BigDecimal amount) {}
```

(one file each, package `com.example.payment.payment.application.dto`)

#### 3.3 `JpaDataPaymentRepository` (replace)

```java
package com.example.payment.payment.infrastructure.repository;

import com.example.payment.payment.application.dto.DailyPaymentTotal;
import com.example.payment.payment.application.dto.PaymentStatusTotal;
import com.example.payment.payment.domain.PaymentEntity;
import com.example.payment.payment.domain.PaymentStatus;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface JpaDataPaymentRepository extends JpaRepository<PaymentEntity, Long> {

  @Query("select p from PaymentEntity p join fetch p.order where p.id = :id")
  Optional<PaymentEntity> findByIdWithOrder(@Param("id") Long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select p from PaymentEntity p join fetch p.order where p.id = :id")
  Optional<PaymentEntity> findByIdForUpdate(@Param("id") Long id);

  @Query(
      value =
          "select p from PaymentEntity p join fetch p.order o "
              + "where (:status is null or p.paymentStatus = :status) "
              + "and (:orderId is null or o.id = :orderId)",
      countQuery =
          "select count(p) from PaymentEntity p "
              + "where (:status is null or p.paymentStatus = :status) "
              + "and (:orderId is null or p.order.id = :orderId)")
  Page<PaymentEntity> search(
      @Param("status") PaymentStatus status, @Param("orderId") Long orderId, Pageable pageable);

  @Query(
      "select new com.example.payment.payment.application.dto.PaymentStatusTotal("
          + "p.paymentStatus, count(p), sum(p.amount)) "
          + "from PaymentEntity p where p.createdAt >= :from and p.createdAt < :to "
          + "group by p.paymentStatus")
  List<PaymentStatusTotal> totalsByStatus(
      @Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

  @Query(
      "select new com.example.payment.payment.application.dto.DailyPaymentTotal("
          + "cast(p.createdAt as LocalDate), count(p), sum(p.amount)) "
          + "from PaymentEntity p where p.createdAt >= :from and p.createdAt < :to "
          + "group by cast(p.createdAt as LocalDate) order by cast(p.createdAt as LocalDate)")
  List<DailyPaymentTotal> dailyTotals(
      @Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

  boolean existsByOrderId(Long orderId);
}
```

- `countQuery` is separate because you cannot `count` with a `join fetch`.
- `select new ...(...)` is a JPQL *constructor expression*: the database does the grouping and
  you get typed records back.
- If Hibernate rejects `cast(... as LocalDate)`, use `extract(date from p.createdAt)`.

`JpaPaymentRepository` (adapter): implement the new port methods by delegating one-to-one
(`findById → findByIdWithOrder`, `findByIdForUpdate → findByIdForUpdate`, `search → search`, …).

#### 3.4 `PaymentView` (replace)

```java
package com.example.payment.payment.application.dto;

import com.example.payment.payment.domain.PaymentEntity;
import com.example.payment.payment.domain.PaymentMethod;
import com.example.payment.payment.domain.PaymentStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentView(
    Long id,
    Long orderId,
    PaymentStatus status,
    PaymentMethod method,
    BigDecimal amount,
    String currency,
    String providerReference,
    String failureReason,
    LocalDateTime createdAt,
    LocalDateTime updatedAt) {

  public static PaymentView from(PaymentEntity p) {
    return new PaymentView(
        p.getId(),
        p.getOrder().getId(),
        p.getPaymentStatus(),
        p.getPaymentMethod(),
        p.getAmount(),
        p.getCurrency(),
        p.getProviderReference(),
        p.getFailureReason(),
        p.getCreatedAt(),
        p.getUpdatedAt());
  }
}
```

And `PaymentHistoryView`:

```java
public record PaymentHistoryView(
    PaymentStatus fromStatus,
    PaymentStatus status,
    StatusChangeSource source,
    String note,
    LocalDateTime changedAt) {
  public static PaymentHistoryView from(PaymentStatusHistoryEntity h) {
    return new PaymentHistoryView(
        h.getFromStatus(), h.getToStatus(), h.getSource(), h.getNote(), h.getChangedAt());
  }
}
```

and `PaymentSummaryView`:

```java
public record PaymentSummaryView(
    String currency,
    BigDecimal totalAmount,
    long totalCount,
    List<PaymentStatusTotal> byStatus,
    List<DailyPaymentTotal> daily) {}
```

#### 3.5 `PaymentService` + `PaymentServiceImpl` (replace)

```java
public interface PaymentService {
  Page<PaymentView> listPayments(PaymentStatus status, Long orderId, Pageable pageable);
  PaymentView getPaymentById(Long id);
  List<PaymentHistoryView> getPaymentHistory(Long id);
  PaymentSummaryView summarize(LocalDate from, LocalDate to);
  PaymentView createPayment(Long orderId, PaymentMethod paymentMethod);
  PaymentView updatePaymentStatus(Long id, PaymentStatus status);
}
```

```java
package com.example.payment.payment.application;

import com.example.payment.order.application.OrderRepository;
import com.example.payment.order.domain.OrderEntity;
import com.example.payment.payment.application.dto.*;
import com.example.payment.payment.application.event.PaymentRequestedEvent;
import com.example.payment.payment.domain.PaymentEntity;
import com.example.payment.payment.domain.PaymentMethod;
import com.example.payment.payment.domain.PaymentStatus;
import com.example.payment.payment.domain.StatusChangeSource;
import com.example.payment.shared.application.ConflictException;
import com.example.payment.shared.application.ResourceNotFoundException;
import com.example.payment.shared.messaging.EventEnvelope;
import com.example.payment.shared.outbox.application.OutboxEventRepository;
import com.example.payment.shared.outbox.domain.OutboxEventEntity;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.slf4j.MDC;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
@Transactional
@RequiredArgsConstructor
public class PaymentServiceImpl implements PaymentService {
  static final String PAYMENT_REQUESTED_EVENT = "payment.requested.v1";
  static final String PAYMENT_REQUESTED_TOPIC = "payment.requested.v1";

  private final PaymentRepository paymentRepository;
  private final OrderRepository orderRepository;
  private final OutboxEventRepository outboxEventRepository;
  private final JsonMapper jsonMapper;

  @Override
  @Transactional(readOnly = true)
  public Page<PaymentView> listPayments(PaymentStatus status, Long orderId, Pageable pageable) {
    return paymentRepository.search(status, orderId, pageable).map(PaymentView::from);
  }

  @Override
  @Transactional(readOnly = true)
  public PaymentView getPaymentById(Long id) {
    return PaymentView.from(getPayment(id));
  }

  @Override
  @Transactional(readOnly = true)
  public List<PaymentHistoryView> getPaymentHistory(Long id) {
    return getPayment(id).getStatusHistory().stream().map(PaymentHistoryView::from).toList();
  }

  @Override
  @Transactional(readOnly = true)
  public PaymentSummaryView summarize(LocalDate from, LocalDate to) {
    var start = from.atStartOfDay();
    var end = to.plusDays(1).atStartOfDay(); // [from, to] inclusive by day
    Map<PaymentStatus, PaymentStatusTotal> found =
        paymentRepository.totalsByStatus(start, end).stream()
            .collect(Collectors.toMap(PaymentStatusTotal::status, Function.identity()));
    // Always return every status, zeros included: the dashboard shows all of them.
    List<PaymentStatusTotal> byStatus =
        Arrays.stream(PaymentStatus.values())
            .map(s -> found.getOrDefault(s, new PaymentStatusTotal(s, 0L, BigDecimal.ZERO)))
            .toList();
    long totalCount = byStatus.stream().mapToLong(PaymentStatusTotal::count).sum();
    BigDecimal totalAmount =
        byStatus.stream().map(PaymentStatusTotal::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
    return new PaymentSummaryView(
        "VND", totalAmount, totalCount, byStatus, paymentRepository.dailyTotals(start, end));
  }

  @Override
  public PaymentView createPayment(Long orderId, PaymentMethod paymentMethod) {
    if (paymentRepository.existsByOrderId(orderId)) { // fast path; DB unique key is the real guard
      throw new ConflictException("A payment already exists for this order");
    }
    OrderEntity order =
        orderRepository
            .findById(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Order", orderId));

    PaymentEntity payment = paymentRepository.save(PaymentEntity.request(order, paymentMethod));

    UUID eventId = UUID.randomUUID();
    outboxEventRepository.save(
        OutboxEventEntity.pending(
            eventId,
            "Payment",
            payment.getId(),
            PAYMENT_REQUESTED_EVENT,
            PAYMENT_REQUESTED_TOPIC,
            payment.getId().toString(), // key = paymentId → same partition → ordered per payment
            serialize(eventId, payment)));
    return PaymentView.from(payment);
  }

  @Override
  public PaymentView updatePaymentStatus(Long id, PaymentStatus status) {
    PaymentEntity payment =
        paymentRepository
            .findByIdForUpdate(id)
            .orElseThrow(() -> new ResourceNotFoundException("Payment", id));
    payment.transitionTo(status, StatusChangeSource.MANUAL, "Changed by operator");
    return PaymentView.from(payment);
  }

  private PaymentEntity getPayment(Long id) {
    return paymentRepository
        .findById(id)
        .orElseThrow(() -> new ResourceNotFoundException("Payment", id));
  }

  private String serialize(UUID eventId, PaymentEntity payment) {
    return jsonMapper.writeValueAsString( // Jackson 3: unchecked exception, no try/catch
        new EventEnvelope<>(
            eventId,
            PAYMENT_REQUESTED_EVENT,
            payment.getId(),
            Instant.now().toString(),
            MDC.get("traceId"),
            new PaymentRequestedEvent(
                payment.getId(),
                payment.getOrder().getId(),
                payment.getAmount(),
                payment.getPaymentMethod())));
  }
}
```

The old `isTransitionAllowed` and `toOrderStatus` methods are deleted. They now live in `PaymentStatus`.

> Leave `PaymentController` compiling for now: temporarily map the old list endpoint to
> `listPayments(null, null, Pageable.unpaged())`. Step 9 rewrites the controller.

#### ✔ Check 3

Restart, then:

```powershell
$api = "http://localhost:8081"
$c = Invoke-RestMethod -Method Post "$api/customers" -ContentType application/json -Body (@{firstName="An";lastName="Nguyen";email="an@example.com";phoneNumber="0900000000"} | ConvertTo-Json)
Invoke-RestMethod -Method Post "$api/product" -ContentType application/json -Body (@{productName="Premium";productDescription="Plan";unitPrice=120000} | ConvertTo-Json)
Invoke-RestMethod -Method Post "$api/orders" -ContentType application/json -Body (@{orderCode="ORD-001";customerId=$c.id;items=@(@{productId=1;quantity=1})} | ConvertTo-Json -Depth 5)
$p = Invoke-RestMethod -Method Post "$api/payments" -ContentType application/json -Body (@{orderId=1;method="EWALLET"} | ConvertTo-Json)
Invoke-RestMethod -Method Patch "$api/payments/$($p.id)/status" -ContentType application/json -Body '{"status":"PROCESSING"}'
```

Then look at the history rows in the database:

```powershell
docker compose exec payment-postgres psql -U payment -d payment -c "select * from payment_status_history"
```

You should see `null→PENDING (SYSTEM)` and `PENDING→PROCESSING (MANUAL)`.
`PATCH` with `{"status":"REFUNDED"}` must return **409**. For now it does so through `BusinessRuleException`.
If it returns 500, do Step 8.3 now.

---

### Step 4 — Inbox: duplicate-safe consumption (≈20 min)

**Why:** Kafka is *at-least-once*. The outbox publisher can send the same event twice: a crash
after the broker ack but before `markPublished`. A consumer rebalance can also redeliver it. So we
remember every `eventId` we finished.

1. **Delete** `shared/inbox/domain/ConsumedEventRepository.java`, the duplicate class in the wrong layer.
2. `shared/inbox/application/ConsumedEventRepository.java` → interface:

```java
package com.example.payment.shared.inbox.application;

import java.util.UUID;

public interface ConsumedEventRepository {
  boolean exists(String consumerName, UUID eventId);

  /** Inserts the row; returns false if it was already there. Must run inside a transaction. */
  boolean recordIfAbsent(String consumerName, UUID eventId);
}
```

3. `JpaDataConsumedEventRepository`:

```java
package com.example.payment.shared.inbox.infrastructure.repository;

import com.example.payment.shared.inbox.domain.ConsumedEventEntity;
import java.time.LocalDateTime;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface JpaDataConsumedEventRepository extends JpaRepository<ConsumedEventEntity, Long> {

  boolean existsByConsumerNameAndEventId(String consumerName, UUID eventId);

  @Modifying
  @Query(
      value =
          """
          insert into consumed_events (consumer_name, event_id, consumed_at)
          values (:consumerName, :eventId, :consumedAt)
          on conflict (consumer_name, event_id) do nothing
          """,
      nativeQuery = true)
  int insertIfAbsent(
      @Param("consumerName") String consumerName,
      @Param("eventId") UUID eventId,
      @Param("consumedAt") LocalDateTime consumedAt);
}
```

4. `JpaConsumedEventRepository` (adapter):

```java
package com.example.payment.shared.inbox.infrastructure.repository;

import com.example.payment.shared.inbox.application.ConsumedEventRepository;
import java.time.LocalDateTime;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Repository
@RequiredArgsConstructor
public class JpaConsumedEventRepository implements ConsumedEventRepository {
  private final JpaDataConsumedEventRepository jpa;

  @Override
  public boolean exists(String consumerName, UUID eventId) {
    return jpa.existsByConsumerNameAndEventId(consumerName, eventId);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY) // fails loudly if called outside a tx
  public boolean recordIfAbsent(String consumerName, UUID eventId) {
    return jpa.insertIfAbsent(consumerName, eventId, LocalDateTime.now()) == 1;
  }
}
```

**Why `ON CONFLICT DO NOTHING` and not "save and catch the unique violation":** in PostgreSQL a failed
statement aborts the *whole* transaction. With `ON CONFLICT` the duplicate is a normal result
(0 rows), so the transaction stays usable.

**Why `MANDATORY`:** the inbox row must be committed **in the same transaction** as the business
change. If it isn't, a crash between the two writes either loses the change or marks it done when it isn't.

---

### Step 5 — Payment provider port + stub (≈20 min)

#### 5.1 `PaymentProviderResult` (replace)

```java
package com.example.payment.payment.application;

public record PaymentProviderResult(boolean approved, String providerReference, String failureReason) {
  public static PaymentProviderResult approved(String providerReference) {
    return new PaymentProviderResult(true, providerReference, null);
  }

  public static PaymentProviderResult declined(String reason) {
    return new PaymentProviderResult(false, null, reason);
  }
}
```

#### 5.2 `PaymentProvider` — rename the first parameter for clarity

```java
public interface PaymentProvider {
  /** Must be idempotent per idempotencyKey: same key → same result, charged at most once. */
  PaymentProviderResult charge(
      Long paymentId, BigDecimal amount, PaymentMethod method, String idempotencyKey);
}
```

#### 5.3 `infrastructure/provider/StubPaymentProvider.java`

```java
package com.example.payment.payment.infrastructure.provider;

import com.example.payment.payment.application.PaymentProvider;
import com.example.payment.payment.application.PaymentProviderResult;
import com.example.payment.payment.domain.PaymentMethod;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Fake gateway. Rules (deterministic, so you can demo both outcomes):
 * amount > decline-above → DECLINED, otherwise APPROVED after `latency`.
 * Remembers results by idempotency key, like real gateways (Stripe, VNPay...) do.
 */
@Slf4j
@Component
public class StubPaymentProvider implements PaymentProvider {
  private final Duration latency;
  private final BigDecimal declineAbove;
  private final Map<String, PaymentProviderResult> resultsByKey = new ConcurrentHashMap<>();

  public StubPaymentProvider(
      @Value("${payment.provider.stub.latency:1500ms}") Duration latency,
      @Value("${payment.provider.stub.decline-above:50000000}") BigDecimal declineAbove) {
    this.latency = latency;
    this.declineAbove = declineAbove;
  }

  @Override
  public PaymentProviderResult charge(
      Long paymentId, BigDecimal amount, PaymentMethod method, String idempotencyKey) {
    PaymentProviderResult result =
        resultsByKey.computeIfAbsent(idempotencyKey, key -> decide(amount));
    log.info("Stub charge paymentId={} key={} approved={}", paymentId, idempotencyKey, result.approved());
    return result;
  }

  private PaymentProviderResult decide(BigDecimal amount) {
    sleep(latency); // so the UI can actually see PROCESSING
    if (amount.compareTo(declineAbove) > 0) {
      return PaymentProviderResult.declined("Declined by provider: amount over limit");
    }
    return PaymentProviderResult.approved(
        "STUB-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
  }

  private static void sleep(Duration d) {
    try {
      Thread.sleep(d.toMillis());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }
}
```

> The idempotency map lives in memory, so it is lost on restart. A real gateway keeps it on its side.
> That is enough for P0, and the bank simulator in P1 will persist it.

---

### Step 6 — The executor service (TASK-006 core) (≈45 min)

#### 6.1 `application/command/ExecutePaymentCommand.java` (replace)

```java
package com.example.payment.payment.application.command;

import java.util.UUID;

/** Only ids: the amount is read from OUR database (source of truth), never trusted from the event. */
public record ExecutePaymentCommand(UUID eventId, Long paymentId) {}
```

#### 6.2 `PaymentExecutionService` (replace)

```java
public interface PaymentExecutionService {
  void execute(ExecutePaymentCommand command);
}
```

#### 6.3 `PaymentExecutionServiceImpl` (replace)

```java
package com.example.payment.payment.application;

import com.example.payment.payment.application.command.ExecutePaymentCommand;
import com.example.payment.payment.domain.PaymentEntity;
import com.example.payment.payment.domain.PaymentMethod;
import com.example.payment.payment.domain.PaymentStatus;
import com.example.payment.payment.domain.StatusChangeSource;
import com.example.payment.shared.application.ResourceNotFoundException;
import com.example.payment.shared.inbox.application.ConsumedEventRepository;
import java.math.BigDecimal;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Slf4j
@Service
public class PaymentExecutionServiceImpl implements PaymentExecutionService {
  static final String CONSUMER_NAME = "payment-executor";

  private final PaymentRepository paymentRepository;
  private final ConsumedEventRepository consumedEventRepository;
  private final PaymentProvider paymentProvider;
  private final TransactionTemplate tx;

  public PaymentExecutionServiceImpl(
      PaymentRepository paymentRepository,
      ConsumedEventRepository consumedEventRepository,
      PaymentProvider paymentProvider,
      PlatformTransactionManager transactionManager) {
    this.paymentRepository = paymentRepository;
    this.consumedEventRepository = consumedEventRepository;
    this.paymentProvider = paymentProvider;
    this.tx = new TransactionTemplate(transactionManager);
  }

  @Override
  public void execute(ExecutePaymentCommand command) {
    // 0. Cheap duplicate check (the real guard is recordIfAbsent in step 3).
    if (consumedEventRepository.exists(CONSUMER_NAME, command.eventId())) {
      log.info("Skip duplicate event {} for payment {}", command.eventId(), command.paymentId());
      return;
    }

    // 1. TX 1 — claim: PENDING → PROCESSING (short tx, row lock released at commit).
    ChargeRequest charge = tx.execute(status -> startProcessing(command));
    if (charge == null) { // payment already final (e.g. operator failed it): just remember the event
      tx.executeWithoutResult(status -> consumedEventRepository.recordIfAbsent(CONSUMER_NAME, command.eventId()));
      return;
    }

    // 2. NO transaction: never hold a DB connection or row lock while waiting on an external system.
    PaymentProviderResult result =
        paymentProvider.charge(charge.paymentId(), charge.amount(), charge.method(), charge.idempotencyKey());

    // 3. TX 2 — outcome + inbox row, atomically.
    tx.executeWithoutResult(status -> finish(command, result));
  }

  private ChargeRequest startProcessing(ExecutePaymentCommand command) {
    PaymentEntity payment =
        paymentRepository
            .findByIdForUpdate(command.paymentId())
            .orElseThrow(() -> new ResourceNotFoundException("Payment", command.paymentId()));

    switch (payment.getPaymentStatus()) {
      case PENDING ->
          payment.transitionTo(PaymentStatus.PROCESSING, StatusChangeSource.SYSTEM, "Executor started");
      case PROCESSING ->
          // We crashed after TX 1 last time. Charge again: the idempotency key prevents a double charge.
          log.warn("Payment {} already PROCESSING, resuming", payment.getId());
      default -> {
        log.info("Payment {} is {}, nothing to execute", payment.getId(), payment.getPaymentStatus());
        return null;
      }
    }
    return new ChargeRequest(
        payment.getId(), payment.getAmount(), payment.getPaymentMethod(), "payment-" + payment.getId());
  }

  private void finish(ExecutePaymentCommand command, PaymentProviderResult result) {
    if (!consumedEventRepository.recordIfAbsent(CONSUMER_NAME, command.eventId())) {
      log.info("Event {} was finished by another delivery", command.eventId());
      return;
    }
    PaymentEntity payment =
        paymentRepository
            .findByIdForUpdate(command.paymentId())
            .orElseThrow(() -> new ResourceNotFoundException("Payment", command.paymentId()));
    if (payment.getPaymentStatus() != PaymentStatus.PROCESSING) {
      log.warn("Payment {} changed to {} during the charge; keeping it", payment.getId(), payment.getPaymentStatus());
      return;
    }
    if (result.approved()) {
      payment.markCompleted(result.providerReference());
    } else {
      payment.markFailed(result.failureReason());
    }
  }

  private record ChargeRequest(Long paymentId, BigDecimal amount, PaymentMethod method, String idempotencyKey) {}
}
```

**Read this part carefully. It is the main lesson of P0.**

| Crash point | What happens on redelivery | Why it's safe |
| --- | --- | --- |
| before TX 1 commits | status still PENDING → normal run | nothing was written |
| after TX 1, before charge | status PROCESSING → "resuming" → charge | inbox row not written yet, so event is not skipped |
| after charge, before TX 2 | PROCESSING → charge again with **same key** | provider returns the stored result, no 2nd charge |
| after TX 2 | `exists(...)` = true → skip | inbox row + final status committed together |

Why `TransactionTemplate` and not `@Transactional` on private methods: Spring's `@Transactional`
works through a proxy, so calling `this.startProcessing()` from inside the class **bypasses** it.
`TransactionTemplate` makes each transaction boundary explicit and visible.

---

### Step 7 — Kafka consumer, retries and a dead-letter topic (≈40 min)

#### 7.1 `infrastructure/messaging/PaymentRequestedConsumer.java` (replace)

```java
package com.example.payment.payment.infrastructure.messaging;

import com.example.payment.payment.application.PaymentExecutionService;
import com.example.payment.payment.application.command.ExecutePaymentCommand;
import com.example.payment.payment.application.event.PaymentRequestedEvent;
import com.example.payment.shared.messaging.EventEnvelope;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.support.Acknowledgment;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "payment.executor.enabled", havingValue = "true")
public class PaymentRequestedConsumer {
  private static final TypeReference<EventEnvelope<PaymentRequestedEvent>> ENVELOPE_TYPE =
      new TypeReference<>() {};

  private final JsonMapper jsonMapper;
  private final PaymentExecutionService paymentExecutionService;

  @KafkaListener(topics = "payment.requested.v1", groupId = "${payment.executor.consumer-group}")
  public void onPaymentRequested(ConsumerRecord<String, String> record, Acknowledgment ack) {
    EventEnvelope<PaymentRequestedEvent> envelope = jsonMapper.readValue(record.value(), ENVELOPE_TYPE);
    log.info(
        "Received {} eventId={} paymentId={} partition={} offset={}",
        envelope.eventType(), envelope.eventId(), envelope.payload().paymentId(),
        record.partition(), record.offset());

    paymentExecutionService.execute(
        new ExecutePaymentCommand(envelope.eventId(), envelope.payload().paymentId()));

    ack.acknowledge(); // commit offset ONLY after the work is committed in the DB
  }
}
```

The consumer is a thin adapter: it parses, maps to a command, calls the application service and acks.
It contains no business logic. (No PII is logged, only ids.)

#### 7.2 `infrastructure/messaging/PaymentExecutorKafkaConfiguration.java` (new)

```java
package com.example.payment.payment.infrastructure.messaging;

import com.example.payment.shared.application.ResourceNotFoundException;
import org.apache.kafka.common.TopicPartition;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.util.backoff.FixedBackOff;
import tools.jackson.core.JacksonException;

@Configuration
@ConditionalOnProperty(name = "payment.executor.enabled", havingValue = "true")
public class PaymentExecutorKafkaConfiguration {

  @Bean
  DefaultErrorHandler kafkaErrorHandler(KafkaTemplate<String, String> kafkaTemplate) {
    DeadLetterPublishingRecoverer recoverer =
        new DeadLetterPublishingRecoverer(
            kafkaTemplate,
            (record, exception) -> new TopicPartition(record.topic() + ".dlt", record.partition()));

    // 3 retries, 2 s apart, then send to payment.requested.v1.dlt and move on.
    DefaultErrorHandler handler = new DefaultErrorHandler(recoverer, new FixedBackOff(2000L, 3));
    // Retrying cannot fix these: go to the DLT immediately.
    handler.addNotRetryableExceptions(JacksonException.class, ResourceNotFoundException.class);
    return handler;
  }
}
```

Boot attaches any `CommonErrorHandler` bean to the default listener container. Without it, one
"poison" message (bad JSON) would be retried forever and block its partition.

#### 7.3 Enable it

`docker-compose.yml` → `payment-local.environment` add `PAYMENT_EXECUTOR_ENABLED: "true"`.
Locally: `$env:PAYMENT_EXECUTOR_ENABLED="true"; $env:KAFKA_OUTBOX_PUBLISHER_ENABLED="true"`.

#### 7.4 Topics — fix `kafka-init`

Today `command: >` is one string. Compose splits it into words, and with `bash -ec` only the
first word becomes the script, so `kafka-topics.sh` most likely runs **without arguments**. Use a list
with one script element, and add the DLT topic (same partition count, because the recoverer keeps the partition):

```yaml
  kafka-init:
    image: apache/kafka:4.4.0
    depends_on:
      kafka:
        condition: service_healthy
    entrypoint: ["/bin/bash", "-ec"]
    command:
      - |
        /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka:19092 --create --if-not-exists --topic payment.requested.v1 --partitions 3 --replication-factor 1
        /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka:19092 --create --if-not-exists --topic payment.requested.v1.dlt --partitions 3 --replication-factor 1
    restart: "no"
    networks:
      - payment-network
```

```powershell
docker compose up -d kafka-init
docker compose exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka:19092 --list
# expect: payment.requested.v1  and  payment.requested.v1.dlt
```

(Auto topic creation is off, so without this the publisher fails with "unknown topic".)

#### ✔ Check 7 — the P0 flow works

Run the app with both env vars. Create customer, product and order as in Check 3, then `POST /payments`, then:

```powershell
1..6 | % { (Invoke-RestMethod "$api/payments/$($p.id)").status; Start-Sleep -Milliseconds 700 }
# PENDING → PROCESSING → ... → COMPLETED
```

- **Failure path:** use a product with `unitPrice = 60000000` → final status `FAILED`, order `PAYMENT_FAILED`.
- **Duplicate path (the inbox demo):** stop the app, rewind the consumer group, start again:

```powershell
docker compose exec kafka /opt/kafka/bin/kafka-consumer-groups.sh --bootstrap-server kafka:19092 `
  --group payment-executor-v1 --reset-offsets --to-earliest --topic payment.requested.v1 --execute
```

  Logs must show `Skip duplicate event ...`, and no status changes.
- **Poison message:** produce `not json` to the topic with `kafka-console-producer.sh`. After the
  error handler gives up, it appears in `payment.requested.v1.dlt` and the partition keeps flowing.

**At this point P0's backend core is done.** The rest makes the API match the frontend.

---

### Step 8 — API foundations (TASK-002) (≈40 min)

#### 8.1 `shared/api/PageResponse.java`

```java
package com.example.payment.shared.api;

import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** Our own stable JSON shape: never serialize Spring's Page directly (its JSON is not a contract). */
public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages) {
  public static <S, T> PageResponse<T> from(Page<S> page, Function<S, T> mapper) {
    return new PageResponse<>(
        page.getContent().stream().map(mapper).toList(),
        page.getNumber(),
        page.getSize(),
        page.getTotalElements(),
        page.getTotalPages());
  }
}
```

#### 8.2 `shared/api/ApiFormats.java` — money as string, time as UTC instant

```java
package com.example.payment.shared.api;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

public final class ApiFormats {
  private ApiFormats() {}

  /** 120000.0000 → "120000"; 99.5000 → "99.5". Strings avoid JS float rounding. */
  public static String money(BigDecimal value) {
    return value == null ? null : value.stripTrailingZeros().toPlainString();
  }

  /** Stored LocalDateTime is UTC (Step 0.4) → "2026-11-10T08:00:00Z". */
  public static Instant utc(LocalDateTime value) {
    return value == null ? null : value.toInstant(ZoneOffset.UTC);
  }
}
```

Contract decision to write in the README: **money = decimal string, no trailing zeros, VND has no
decimals; timestamps = ISO-8601 UTC with `Z`.**

#### 8.3 `ApiExceptionHandler` — add these handlers (keep the existing ones)

```java
@Slf4j // add import lombok.extern.slf4j.Slf4j
...
  @ExceptionHandler(BusinessRuleException.class)
  public ProblemDetail handleBusinessRule(BusinessRuleException exception) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, exception.getMessage());
    problem.setTitle("Business rule violated");
    return problem;
  }

  /** ?status=FOO or /payments/abc */
  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  public ProblemDetail handleTypeMismatch(MethodArgumentTypeMismatchException exception) {
    return ProblemDetail.forStatusAndDetail(
        HttpStatus.BAD_REQUEST, "Invalid value for parameter '" + exception.getName() + "'");
  }

  /** ?sort=doesNotExist,asc */
  @ExceptionHandler(PropertyReferenceException.class)
  public ProblemDetail handleBadSort(PropertyReferenceException exception) {
    return ProblemDetail.forStatusAndDetail(
        HttpStatus.BAD_REQUEST, "Unknown sort property '" + exception.getPropertyName() + "'");
  }

  /** Safety net: never leak stack traces or internal messages. */
  @ExceptionHandler(Exception.class)
  public ProblemDetail handleUnexpected(Exception exception) {
    if (exception instanceof ErrorResponse errorResponse) {
      return errorResponse.getBody(); // Spring's own 404/405/415... keep their status
    }
    log.error("Unhandled exception", exception);
    return ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected error");
  }
```

Imports: `org.springframework.web.method.annotation.MethodArgumentTypeMismatchException`,
`org.springframework.data.mapping.PropertyReferenceException`,
`org.springframework.web.ErrorResponse`, `com.example.payment.shared.domain.BusinessRuleException`.
Also give the 404 one a title: `problem.setTitle("Not found")`.

---

### Step 9 — Pagination + response shapes on every list (TASK-002) (≈60 min)

The pattern is the same for every module, so it is shown in full for **payments** and **products**.
The differences for customers and orders follow.

#### 9.1 Payments controller (replace)

```java
package com.example.payment.payment.api;

import com.example.payment.payment.api.request.CreatePaymentRequest;
import com.example.payment.payment.api.request.UpdatePaymentStatusRequest;
import com.example.payment.payment.api.response.PaymentHistoryResponse;
import com.example.payment.payment.api.response.PaymentResponse;
import com.example.payment.payment.api.response.PaymentSummaryResponse;
import com.example.payment.payment.application.PaymentService;
import com.example.payment.payment.domain.PaymentStatus;
import com.example.payment.shared.api.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Payments")
@RestController
@RequestMapping("/payments")
@RequiredArgsConstructor
public class PaymentController {
  private final PaymentService paymentService;

  @Operation(operationId = "listPayments")
  @GetMapping
  public PageResponse<PaymentResponse> listPayments(
      @RequestParam(required = false) PaymentStatus status,
      @RequestParam(required = false) Long orderId,
      @ParameterObject @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
          Pageable pageable) {
    return PageResponse.from(
        paymentService.listPayments(status, orderId, pageable), PaymentResponse::from);
  }

  @Operation(operationId = "getPaymentSummary")
  @GetMapping("/summary") // literal path wins over /{id}
  public PaymentSummaryResponse getPaymentSummary(
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
    LocalDate end = to != null ? to : LocalDate.now(ZoneOffset.UTC);
    LocalDate start = from != null ? from : end.minusDays(29); // default: last 30 days
    return PaymentSummaryResponse.from(paymentService.summarize(start, end));
  }

  @Operation(operationId = "getPayment")
  @GetMapping("/{id}")
  public PaymentResponse getPayment(@PathVariable Long id) {
    return PaymentResponse.from(paymentService.getPaymentById(id));
  }

  @Operation(operationId = "getPaymentHistory")
  @GetMapping("/{id}/history")
  public List<PaymentHistoryResponse> getPaymentHistory(@PathVariable Long id) {
    return paymentService.getPaymentHistory(id).stream().map(PaymentHistoryResponse::from).toList();
  }

  @Operation(operationId = "createPayment")
  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public PaymentResponse createPayment(@Valid @RequestBody CreatePaymentRequest request) {
    return PaymentResponse.from(paymentService.createPayment(request.orderId(), request.method()));
  }

  @Operation(operationId = "updatePaymentStatus")
  @PatchMapping("/{id}/status")
  public PaymentResponse updatePaymentStatus(
      @PathVariable Long id, @Valid @RequestBody UpdatePaymentStatusRequest request) {
    return PaymentResponse.from(paymentService.updatePaymentStatus(id, request.status()));
  }
}
```

#### 9.2 Payment response records (`payment/api/response/`)

```java
public record PaymentResponse(
    Long id, Long orderId, PaymentStatus status, PaymentMethod method,
    String amount, String currency, String failureReason,
    Instant createdAt, Instant updatedAt) {
  public static PaymentResponse from(PaymentView v) {
    return new PaymentResponse(
        v.id(), v.orderId(), v.status(), v.method(),
        ApiFormats.money(v.amount()), v.currency(), v.failureReason(),
        ApiFormats.utc(v.createdAt()), ApiFormats.utc(v.updatedAt()));
  }
}

public record PaymentHistoryResponse(
    PaymentStatus fromStatus, PaymentStatus status, StatusChangeSource source,
    String note, Instant changedAt) {
  public static PaymentHistoryResponse from(PaymentHistoryView v) {
    return new PaymentHistoryResponse(
        v.fromStatus(), v.status(), v.source(), v.note(), ApiFormats.utc(v.changedAt()));
  }
}

public record PaymentSummaryResponse(
    String currency, String totalAmount, long totalCount,
    List<StatusTotal> byStatus, List<DailyTotal> daily) {
  public record StatusTotal(PaymentStatus status, long count, String amount) {}
  public record DailyTotal(LocalDate date, long count, String amount) {}

  public static PaymentSummaryResponse from(PaymentSummaryView v) {
    return new PaymentSummaryResponse(
        v.currency(),
        ApiFormats.money(v.totalAmount()),
        v.totalCount(),
        v.byStatus().stream()
            .map(s -> new StatusTotal(s.status(), s.count(), ApiFormats.money(s.amount())))
            .toList(),
        v.daily().stream()
            .map(d -> new DailyTotal(d.date(), d.count(), ApiFormats.money(d.amount())))
            .toList());
  }
}
```

These shapes match `frontend/src/api/types.ts` (`Payment`, `PaymentHistory`, `PaymentSummary`).

#### 9.3 Products: `/product` → `/products` + paging

- Controller: `@RequestMapping("/products")`, `@Tag(name = "Products")`, operationIds
  `listProducts`, `getProduct`, `createProduct`, `updateProduct`, `deleteProduct`.
- `ProductResponse(Long id, String productName, String productDescription, String unitPrice)` with
  a `from(ProductView)` that uses `ApiFormats.money`.
- Port: `Page<ProductEntity> findAll(Pageable pageable);`
- JpaData: `@Query("select p from ProductEntity p where p.isActive = true") Page<ProductEntity> findAllActive(Pageable pageable);`
- Service: `Page<ProductView> listProducts(Pageable pageable)` → `productRepository.findAll(pageable).map(ProductView::from)`.
- Controller list:

```java
@Operation(operationId = "listProducts")
@GetMapping
public PageResponse<ProductResponse> listProducts(
    @ParameterObject @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
        Pageable pageable) {
  return PageResponse.from(productService.listProducts(pageable), ProductResponse::from);
}
```

#### 9.4 Customers — the same as products (`listCustomers` …), no filters.

#### 9.5 Orders — paging + filters + richer view

- `OrderView` add `String currency, String customerName, LocalDateTime createdAt`
  (`customerName = user.getFirstName() + " " + user.getLastName()`).
- `OrderResponse`: `orderAmount`/item `price` → `String` via `ApiFormats.money`, `createdAt` → `Instant`,
  add `currency`, `customerName`.
- Port `Page<OrderEntity> search(OrderStatus status, Long customerId, Pageable pageable);`
- JpaData:

```java
@Query(
    value =
        "select o from OrderEntity o join fetch o.user "
            + "where o.isActive = true "
            + "and (:status is null or o.orderStatus = :status) "
            + "and (:customerId is null or o.user.id = :customerId)",
    countQuery =
        "select count(o) from OrderEntity o where o.isActive = true "
            + "and (:status is null or o.orderStatus = :status) "
            + "and (:customerId is null or o.user.id = :customerId)")
Page<OrderEntity> search(
    @Param("status") OrderStatus status, @Param("customerId") Long customerId, Pageable pageable);
```

  **Do not `join fetch o.orderItems` in a paged query.** With a collection fetch Hibernate cannot use
  SQL `LIMIT`. It loads *all* rows and pages in memory (warning HHH90003004). Items load lazily
  in batches of 50 thanks to `default_batch_fetch_size` (Step 0.2), so that's 2–3 queries instead of N+1.
- `createOrder` now returns `OrderView` and the controller returns it with 201. The UI needs the new
  id to navigate to the order.
- `GET /orders?status=PENDING&customerId=1&page=0&size=20&sort=createdAt,desc`

#### ✔ Check 9

```powershell
Invoke-RestMethod "$api/payments?status=COMPLETED&size=5" | ConvertTo-Json -Depth 5
Invoke-RestMethod "$api/payments/summary" | ConvertTo-Json -Depth 5
Invoke-RestMethod "$api/payments/1/history" | ConvertTo-Json
Invoke-RestMethod "$api/products?sort=nope,asc"   # → 400 ProblemDetail
```

---

### Step 10 — Outbox monitor, read-only (TASK-010) (≈30 min)

1. Port `OutboxEventRepository` add:

```java
Page<OutboxEventEntity> search(OutboxEventStatus status, String eventType, Pageable pageable);
Optional<OutboxEventEntity> findById(Long id);
```

2. JpaData:

```java
@Query(
    "select e from OutboxEventEntity e where e.isActive = true "
        + "and (:status is null or e.status = :status) "
        + "and (:eventType is null or e.eventType = :eventType)")
Page<OutboxEventEntity> search(
    @Param("status") OutboxEventStatus status, @Param("eventType") String eventType, Pageable pageable);
```

3. `shared/outbox/application/OutboxEventQueryService.java`: a `@Service @Transactional(readOnly = true)`
   with `list(...)` and `get(id)`. It throws `ResourceNotFoundException("OutboxEvent", id)`.
4. `shared/outbox/api/OutboxEventResponse.java`:

```java
public record OutboxEventResponse(
    Long id, UUID eventId, String eventType, String aggregateType, Long aggregateId,
    String topic, OutboxEventStatus status, int attempts, Instant nextRetryAt,
    String lastError, Instant createdAt, Instant publishedAt) {

  public static OutboxEventResponse from(OutboxEventEntity e) {
    return new OutboxEventResponse(
        e.getId(), e.getEventId(), e.getEventType(), e.getAggregateType(), e.getAggregateId(),
        e.getTopic(), e.getStatus(), e.getRetryCount(),
        e.getStatus() == OutboxEventStatus.PENDING ? ApiFormats.utc(e.getAvailableAt()) : null,
        e.getLastError(), ApiFormats.utc(e.getCreatedAt()), ApiFormats.utc(e.getPublishedAt()));
  }
}
```

5. `shared/outbox/api/OutboxEventController.java`: `@Tag(name = "Outbox")`, `@RequestMapping("/outbox-events")`,
   `GET` list (`listOutboxEvents`, filters `status`, `eventType`, paging) and `GET /{id}` (`getOutboxEvent`).
   **No write endpoints.** Retrying FAILED events is a P6 "DLT replay" feature.

The payload is left out on purpose: in later phases payloads can contain personal data.

> The frontend type lists `PENDING | PUBLISHED | FAILED`. The backend also has `IN_PROGRESS`
> (leased by a publisher). Tell fe-dev to add it.

---

### Step 11 — OpenAPI (TASK-002) (≈15 min)

`pom.xml`:

```xml
<dependency>
    <groupId>org.springdoc</groupId>
    <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    <version>3.0.0</version> <!-- 3.x line = Spring Boot 4; use the newest 3.0.x on Maven Central -->
</dependency>
```

`application.properties`:

```properties
springdoc.api-docs.path=/v3/api-docs
springdoc.swagger-ui.path=/swagger-ui.html
```

Give every controller a `@Tag` and every method an `@Operation(operationId = "...")`
(customers/products/orders: `list|get|create|update|delete` + `Customer(s)` / `Product(s)` /
`Order(s)`). The frontend generates its client from these names, so treat them as part of the contract.

✔ Open `http://localhost:8081/swagger-ui.html` and run the whole flow from the browser.

---

### Step 12 — Tests (≈45 min)

#### 12.1 Domain: `src/test/java/com/example/payment/payment/domain/PaymentEntityTest.java`

```java
class PaymentEntityTest {

  @Test
  void requestStartsPendingAndWritesFirstHistoryRow() {
    PaymentEntity payment = PaymentEntity.request(pendingOrder("120000"), PaymentMethod.EWALLET);

    assertEquals(PaymentStatus.PENDING, payment.getPaymentStatus());
    assertEquals(OrderStatus.PAYMENT_PROCESSING, payment.getOrder().getOrderStatus());
    assertEquals(new BigDecimal("120000"), payment.getAmount());
    assertEquals(1, payment.getStatusHistory().size());
  }

  @Test
  void completedPaymentMarksOrderPaid() {
    PaymentEntity payment = PaymentEntity.request(pendingOrder("120000"), PaymentMethod.CARD);
    payment.transitionTo(PaymentStatus.PROCESSING, StatusChangeSource.SYSTEM, "start");
    payment.markCompleted("STUB-1");

    assertEquals(OrderStatus.PAID, payment.getOrder().getOrderStatus());
    assertEquals("STUB-1", payment.getProviderReference());
    assertEquals(3, payment.getStatusHistory().size());
  }

  @Test
  void invalidTransitionIsRejected() {
    PaymentEntity payment = PaymentEntity.request(pendingOrder("1"), PaymentMethod.CARD);
    assertThrows(
        BusinessRuleException.class,
        () -> payment.transitionTo(PaymentStatus.REFUNDED, StatusChangeSource.MANUAL, null));
  }

  static OrderEntity pendingOrder(String amount) {
    OrderEntity order = new OrderEntity();
    order.setOrderStatus(OrderStatus.PENDING);
    order.setOrderAmount(new BigDecimal(amount));
    return order;
  }
}
```

#### 12.2 Executor: `PaymentExecutionServiceImplTest`

```java
@ExtendWith(MockitoExtension.class)
class PaymentExecutionServiceImplTest {
  @Mock PaymentRepository paymentRepository;
  @Mock ConsumedEventRepository consumedEventRepository;
  @Mock PaymentProvider paymentProvider;
  @Mock PlatformTransactionManager transactionManager; // TransactionTemplate just calls through

  PaymentExecutionServiceImpl service;
  final UUID eventId = UUID.randomUUID();

  @BeforeEach
  void setUp() {
    service = new PaymentExecutionServiceImpl(
        paymentRepository, consumedEventRepository, paymentProvider, transactionManager);
  }

  @Test
  void approvedChargeCompletesPayment() {
    PaymentEntity payment = pendingPayment(7L, "120000");
    when(paymentRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(payment));
    when(paymentProvider.charge(eq(7L), any(), eq(PaymentMethod.EWALLET), eq("payment-7")))
        .thenReturn(PaymentProviderResult.approved("STUB-1"));
    when(consumedEventRepository.recordIfAbsent("payment-executor", eventId)).thenReturn(true);

    service.execute(new ExecutePaymentCommand(eventId, 7L));

    assertEquals(PaymentStatus.COMPLETED, payment.getPaymentStatus());
    assertEquals(OrderStatus.PAID, payment.getOrder().getOrderStatus());
  }

  @Test
  void declinedChargeFailsPayment() { /* same, with declined("over limit") → FAILED, PAYMENT_FAILED */ }

  @Test
  void duplicateEventIsSkipped() {
    when(consumedEventRepository.exists("payment-executor", eventId)).thenReturn(true);

    service.execute(new ExecutePaymentCommand(eventId, 7L));

    verifyNoInteractions(paymentProvider, paymentRepository);
  }

  @Test
  void alreadyFailedPaymentIsNotCharged() { /* operator set FAILED first → provider never called */ }

  static PaymentEntity pendingPayment(long id, String amount) {
    PaymentEntity p = PaymentEntity.request(PaymentEntityTest.pendingOrder(amount), PaymentMethod.EWALLET);
    ReflectionTestUtils.setField(p, "id", id);
    return p;
  }
}
```

Write the two `/* ... */` tests yourself. They are good practice.

#### 12.3 Web layer: `PaymentControllerTest`

```java
@WebMvcTest(PaymentController.class) // Boot 4: org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
class PaymentControllerTest {
  @Autowired MockMvc mockMvc;
  @MockitoBean PaymentService paymentService; // org.springframework.test.context.bean.override.mockito

  @Test
  void missingOrderIdReturnsValidationProblem() throws Exception {
    mockMvc.perform(post("/payments").contentType(MediaType.APPLICATION_JSON).content("{\"method\":\"EWALLET\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.title").value("Validation failed"))
        .andExpect(jsonPath("$.fieldErrors[0].field").value("orderId"));
  }

  @Test
  void invalidTransitionReturns409() throws Exception {
    when(paymentService.updatePaymentStatus(1L, PaymentStatus.REFUNDED))
        .thenThrow(new BusinessRuleException("Payment status cannot transition from PENDING to REFUNDED"));

    mockMvc.perform(patch("/payments/1/status").contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"REFUNDED\"}"))
        .andExpect(status().isConflict());
  }

  @Test
  void listReturnsPageShape() { /* mock listPayments → new PageImpl<>(List.of(view)); expect $.content, $.totalElements */ }
}
```

#### 12.4 Fix the old test

`PaymentServiceImplTest`: Jackson 3 (Step 0.3). It also needs `order.setOrderStatus(PENDING)` and
`setOrderAmount`, which it already has, plus `currency` (defaults to `"VND"`). The constructor now takes `JsonMapper`.

#### ✔ Gate

```powershell
.\mvnw.cmd spotless:apply
.\mvnw.cmd spotless:check test   # with docker postgres+kafka up (contextLoads needs them)
```

---

### Step 13 — Wire the real backend to the web admin (≈20 min)

```powershell
cd frontend
$env:VITE_MOCK="0"; npm run dev      # turns MSW off; /api → http://localhost:8081
```

Walk the P0 screens: customers → products → order → payment → watch the detail timeline update
without a refresh. Expect a few mismatches. Note them for a fe-dev task, and don't patch the FE yourself:

- **ids:** frontend types use `string` ids; the backend sends numbers. Either the FE regenerates its types from
  `/v3/api-docs` (planned) or we decide to serialize ids as strings. That's a Lead decision; I recommend
  the FE adapts.
- Outbox `IN_PROGRESS` status (Step 10).
- `PaymentHistory` also has `fromStatus` now, which is extra and harmless.

Then update `backend/README.md` (endpoint table, money/time contract, executor + DLT) and the board.

---

## Part C — After today (preview, no code yet)

1. **Flyway** baseline (`V1__baseline.sql` generated from the current schema), `ddl-auto=validate`.
   Switch timestamps to `Instant`/`timestamptz` in that same migration.
2. **Idempotency-Key** header on `POST /payments` (table `idempotency_keys`: key, request hash, response).
3. **Testcontainers** integration test: real Postgres + Kafka, full flow + duplicate redelivery.
4. Then **P1 banking foundation**: identity/JWT, ledger engine (journal, accounts, debit = credit),
   wallet top-up via bank-sim, P2P transfer. The web already runs these on the mock (`src/mocks/banking.ts`),
   so the contract is there to copy.

## Order of work at a glance

| # | Step | Board task | Done when |
| --- | --- | --- | --- |
| 0 | Baseline (config, Jackson 3, UTC) | — | `/actuator/health` UP on 8081 |
| 1 | Money columns, currency, BusinessRuleException, DB reset | TASK-002 | app starts on fresh DB |
| 2 | State machine in domain + history entity | TASK-008 | history rows on create/patch |
| 3 | PaymentServiceImpl on the domain | TASK-002/008 | Check 3 passes |
| 4 | Inbox repository | TASK-006 | compiles |
| 5 | Provider result + stub | TASK-006 | compiles |
| 6 | Executor service | TASK-006 | unit tests green |
| 7 | Consumer + DLT + topics | TASK-006 | Check 7: COMPLETED, FAILED, duplicate skip, poison → DLT |
| 8 | PageResponse, ApiFormats, errors | TASK-002 | 400/404/409/500 are ProblemDetail |
| 9 | Paging + shapes, `/products` | TASK-002/009 | Check 9 |
| 10 | Outbox monitor | TASK-010 | `GET /outbox-events` |
| 11 | OpenAPI | TASK-002 | swagger UI lists operationIds |
| 12 | Tests | all | `spotless:check test` green |
| 13 | Web admin on real API | — | P0 demo works without refresh |
