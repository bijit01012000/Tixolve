package com.tixolve.auth.entity;

/**
 * Application roles — matches the Spring Security {@code GrantedAuthority} naming convention.
 *
 * <p>The {@code ROLE_} prefix is required by Spring Security's {@code hasRole()} method.
 * {@code hasRole("ADMIN")} checks for {@code ROLE_ADMIN} authority, so always store and
 * return these full strings.
 *
 * <p>Stored as VARCHAR in the {@code role_mappings} table. Using an enum here gives
 * type safety in Java while keeping the DB flexible.
 *
 * <p>Privilege order (highest to lowest): ROLE_ADMIN > ROLE_AGENT > ROLE_USER
 */
public enum AppRole {

    /** Standard user: can chat with AI, view their own tickets, create new tickets. */
    ROLE_USER,

    /** Support agent: can view and manage all tickets, respond to tickets, change status. */
    ROLE_AGENT,

    /** Administrator: full access — knowledge base management, user management, all tickets. */
    ROLE_ADMIN;

    /**
     * Returns the role as a Spring Security authority string.
     * Redundant here since the enum name already has the ROLE_ prefix,
     * but explicit for clarity when converting to/from GrantedAuthority.
     */
    public String toAuthority() {
        return this.name();
    }
}
