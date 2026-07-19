package com.tixolve.auth.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * JPA entity representing an application user in auth-service.
 *
 * <p><b>Relationship to Keycloak:</b> Keycloak is the identity source of truth.
 * This entity stores app-specific metadata that Keycloak doesn't own:
 * display preferences, internal UUID, tenant assignment.
 * The {@code keycloakId} field is the bridge between the two systems.
 *
 * <p><b>Why UUID primary key?</b>
 * UUIDs are globally unique — safe to generate in the application without a
 * DB round-trip. They don't expose sequential IDs to clients (no enumeration
 * attack). The downside: slightly larger index size vs bigint. Acceptable trade-off
 * for a distributed system where IDs may be generated across multiple service instances.
 *
 * <p><b>INTERVIEW NOTE — @Column(updatable = false) on keycloakId:</b>
 * Once set, the Keycloak ID should never change (Keycloak doesn't change user UUIDs).
 * Making it non-updatable at the JPA level prevents accidental overwrite.
 *
 * <p><b>Optimistic locking (@Version):</b> The {@code version} field enables
 * Hibernate's optimistic locking. If two concurrent requests update the same user,
 * the second one fails with {@code OptimisticLockException} rather than silently
 * overwriting. This is the correct approach for rarely-contended entities.
 */
@Entity
@Table(
    name = "users",
    indexes = {
        @Index(name = "idx_users_keycloak_id", columnList = "keycloak_id"),
        @Index(name = "idx_users_tenant_id",   columnList = "tenant_id"),
        @Index(name = "idx_users_email",       columnList = "email")
    }
)
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    /** JWT sub claim — the immutable Keycloak user UUID */
    @Column(name = "keycloak_id", unique = true, nullable = false, updatable = false, length = 36)
    private String keycloakId;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "email", unique = true, nullable = false, length = 255)
    private String email;

    @Column(name = "display_name", length = 255)
    private String displayName;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /**
     * Optimistic locking version. Hibernate automatically increments this
     * on each UPDATE and checks it to detect concurrent modifications.
     */
    @Version
    private Long version;

    /**
     * One user can have multiple roles (possibly in different tenants).
     * CascadeType.ALL: role_mappings are created/deleted with the user.
     * orphanRemoval: removing a RoleMapping from this list deletes the DB row.
     * FetchType.LAZY: don't load roles unless explicitly requested.
     */
    @OneToMany(
        mappedBy = "user",
        cascade = CascadeType.ALL,
        orphanRemoval = true,
        fetch = FetchType.LAZY
    )
    private List<RoleMapping> roleMappings = new ArrayList<>();

    // ---------------------------------------------------------------------------
    // Lifecycle callbacks
    // ---------------------------------------------------------------------------

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    // ---------------------------------------------------------------------------
    // Constructors
    // ---------------------------------------------------------------------------

    protected User() {
        // JPA requires a no-arg constructor; protected to discourage direct use
    }

    /** Factory constructor — use this in application code */
    public User(String keycloakId, String tenantId, String email, String displayName) {
        this.keycloakId   = keycloakId;
        this.tenantId     = tenantId;
        this.email        = email;
        this.displayName  = displayName;
    }

    // ---------------------------------------------------------------------------
    // Getters — no public setters for immutable fields (keycloakId, tenantId, createdAt)
    // ---------------------------------------------------------------------------

    public UUID    getId()          { return id; }
    public String  getKeycloakId()  { return keycloakId; }
    public String  getTenantId()    { return tenantId; }
    public String  getEmail()       { return email; }
    public String  getDisplayName() { return displayName; }
    public boolean isActive()       { return active; }
    public Instant getCreatedAt()   { return createdAt; }
    public Instant getUpdatedAt()   { return updatedAt; }
    public Long    getVersion()     { return version; }
    public List<RoleMapping> getRoleMappings() { return roleMappings; }

    // Mutable fields — setters provided
    public void setEmail(String email)             { this.email = email; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public void setActive(boolean active)          { this.active = active; }
}
