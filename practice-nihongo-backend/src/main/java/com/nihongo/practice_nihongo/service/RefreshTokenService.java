package com.nihongo.practice_nihongo.service;

import com.nihongo.practice_nihongo.model.RefreshToken;
import com.nihongo.practice_nihongo.model.User;
import com.nihongo.practice_nihongo.repository.RefreshTokenRepository;
import com.nihongo.practice_nihongo.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Service
public class RefreshTokenService {
    private final Long refreshTokenDurationMs = 2592000000L; // 30 days

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private UserRepository userRepository;

    @Transactional
    public RefreshToken createRefreshToken(Long userId) {
        User user = userRepository.findById(userId).orElseThrow(() -> new RuntimeException("User not found"));
        
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUser(user);
        refreshToken.setExpiryDate(Instant.now().plusMillis(refreshTokenDurationMs));
        refreshToken.setToken(UUID.randomUUID().toString());
        
        refreshToken = refreshTokenRepository.save(refreshToken);
        return refreshToken;
    }

    // Rotate only this device's token and renew its 30-day inactivity window.
    @Transactional
    public Optional<RefreshToken> rotateToken(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        return refreshTokenRepository.findByTokenForUpdate(token).flatMap(current -> {
            if (!current.getExpiryDate().isAfter(Instant.now())) {
                refreshTokenRepository.delete(current);
                return Optional.empty();
            }
            current.setToken(UUID.randomUUID().toString());
            current.setExpiryDate(Instant.now().plusMillis(refreshTokenDurationMs));
            return Optional.of(refreshTokenRepository.save(current));
        });
    }

    @Transactional
    public void deleteToken(RefreshToken token) {
        refreshTokenRepository.delete(token);
    }

    public Optional<RefreshToken> findByToken(String token) {
        return refreshTokenRepository.findByToken(token);
    }

    public RefreshToken verifyExpiration(RefreshToken token) {
        if (token.getExpiryDate().compareTo(Instant.now()) < 0) {
            refreshTokenRepository.delete(token);
            throw new RuntimeException("Refresh token was expired. Please sign in again.");
        }
        return token;
    }
}
