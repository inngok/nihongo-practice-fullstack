package com.nihongo.practice_nihongo.service;

import com.nihongo.practice_nihongo.model.RefreshToken;
import com.nihongo.practice_nihongo.model.User;
import com.nihongo.practice_nihongo.repository.RefreshTokenRepository;
import com.nihongo.practice_nihongo.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {
    @Mock RefreshTokenRepository tokens;
    @Mock UserRepository users;
    @InjectMocks RefreshTokenService service;

    @Test
    void loginCreatesIndependentDeviceSessions() {
        User user = new User();
        when(users.findById(1L)).thenReturn(Optional.of(user));
        when(tokens.save(any())).thenAnswer(call -> call.getArgument(0));
        RefreshToken first = service.createRefreshToken(1L);
        RefreshToken second = service.createRefreshToken(1L);
        assertNotEquals(first.getToken(), second.getToken());
        assertSame(user, first.getUser());
        verify(tokens, never()).deleteByUser(any());
        assertTrue(first.getExpiryDate().isAfter(Instant.now().plus(29, ChronoUnit.DAYS)));
    }

    @Test
    void refreshRotatesOnlyTheCurrentDeviceAndRenewsExpiry() {
        RefreshToken session = new RefreshToken(7L, new User(), "old-token", Instant.now().plusSeconds(60));
        when(tokens.findByTokenForUpdate("old-token")).thenReturn(Optional.of(session));
        when(tokens.save(any())).thenAnswer(call -> call.getArgument(0));
        RefreshToken result = service.rotateToken("old-token").orElseThrow();
        assertEquals(7L, result.getId());
        assertNotEquals("old-token", result.getToken());
        assertTrue(result.getExpiryDate().isAfter(Instant.now().plus(29, ChronoUnit.DAYS)));
        verify(tokens, never()).deleteByUser(any());
        verify(tokens, never()).delete(any());
    }

    @Test
    void expiredSessionIsRejectedAndRemoved() {
        RefreshToken session = new RefreshToken(7L, new User(), "expired", Instant.now().minusSeconds(1));
        when(tokens.findByTokenForUpdate("expired")).thenReturn(Optional.of(session));
        assertTrue(service.rotateToken("expired").isEmpty());
        verify(tokens).delete(session);
        verify(tokens, never()).save(any());
    }

    @Test
    void unknownOrMissingTokensAreRejected() {
        when(tokens.findByTokenForUpdate("unknown")).thenReturn(Optional.empty());
        assertTrue(service.rotateToken("unknown").isEmpty());
        assertTrue(service.rotateToken(null).isEmpty());
        assertTrue(service.rotateToken(" ").isEmpty());
        verify(tokens, never()).save(any());
    }
}
