package com.tixolve.auth.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/**
 * JPA entity for user role assignments within a tenant.
 *
 * <p>A user can have one role per tenant (enforced by the UNIQUE constraint
 * in V2__create_role_mappings_table.sql on (user_id, tenant_id, role)).
 *
 * <p><b>INTERVIEW NOTE — Why store roles in the DB and not just read from JWT?</b>
 * JWT roles are set at login time and are stale until the token expires (up to
 * 5 minutes). If an admin revokes a role, the user keeps it until token refresh.
 * DB roles allow immediate revocation: the service checks the DB on each request.
 * The cost: one extra DB read per request (acceptable; result can be cached in Redis).
 * For MVP we accept the 5-min JWT staleness and only use DB roles for admin operations.
 */
@Entity
@Table(
    name = "role_mappings",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uidx_role_mappings_user_tenant_role",
            columnNames = {"user_id", "tenant_id", "role"}
        )
    },
    indexes = {
        @Index(name = "idx_role_mappings_user_tenant", columnList = "user_id, tenant_id")
    }
)
public class RoleMapping {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    /** Owning side of the User ↔ RoleMapping relationship */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private User user;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 50)
    private AppRole role;

    @Column(name = "granted_at", nullable = false, updatable = false)
    private Instant grantedAt;

    /** The admin user who granted this role. Null for system-assigned roles. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "granted_by")
    private User grantedBy;

    @PrePersist
    protected void onCreate() {
        this.grantedAt = Instant.now();
    }

    // Constructors

    protected RoleMapping() {}

    public RoleMapping(User user, String tenantId, AppRole role) {
        this.user     = user;
        this.tenantId = tenantId;
        this.role     = role;
    }

    public RoleMapping(User user, String tenantId, AppRole role, User grantedBy) {
        this(user, tenantId, role);
        this.grantedBy = grantedBy;
    }

    // Getters

    public UUID      getId()        { return id; }
    public User      getUser()      { return user; }
    public String    getTenantId()  { return tenantId; }
    public AppRole   getRole()      { return role; }
    public Instant   getGrantedAt() { return grantedAt; }
    public User      getGrantedBy() { return grantedBy; }
}
