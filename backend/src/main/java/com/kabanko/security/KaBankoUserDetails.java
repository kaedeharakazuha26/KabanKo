package com.kabanko.security;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.UserRole;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;
import java.util.Objects;

public class KaBankoUserDetails implements UserDetails {

    private final User user;
    private final List<GrantedAuthority> authorities;

    public KaBankoUserDetails(User user) {
        this.user = Objects.requireNonNull(user, "user must not be null");
        this.authorities = List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));
    }

    public Long getUserId() {
        return user.getId();
    }

    public UserRole getRole() {
        return user.getRole();
    }

    public int getTokenVersion() {
        return user.getTokenVersion();
    }

    @JsonIgnore
    public User getUser() {
        return user;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @JsonIgnore
    @Override
    public String getPassword() {
        return user.getPasswordHash();
    }

    @Override
    public String getUsername() {
        return user.getUsername();
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return user.isActive();
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return user.isActive();
    }
}
