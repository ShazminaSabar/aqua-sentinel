
package com.aquasentinel.backend.service;

import com.aquasentinel.backend.model.User;
import com.aquasentinel.backend.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public User registerUser(User user) {
        if (userRepository.findByUsername(user.getUsername()).isPresent()) {
            throw new RuntimeException("Callsign already registered in fleet");
        }
        user.setPassword(passwordEncoder.encode(user.getPassword()));
        if (user.getRole() == null || user.getRole().isBlank()) {
            user.setRole("PLAYER");
        }
        return userRepository.save(user);
    }

    public Optional<User> loginUser(String username, String rawPassword) {
        Optional<User> userOpt = userRepository.findByUsername(username);
        if (userOpt.isPresent() && passwordEncoder.matches(rawPassword, userOpt.get().getPassword())) {
            return userOpt;
        }
        return Optional.empty();
    }

    public Optional<User> findByUsername(String username) {
        return userRepository.findByUsername(username);
    }

    public User saveGameResult(String username, int score, int combo) {
        User user = userRepository.findByUsername(username).orElseGet(() -> {
            User newUser = new User();
            newUser.setUsername(username);
            newUser.setPassword(passwordEncoder.encode("default_session_pass"));
            newUser.setRole("PLAYER");
            return userRepository.save(newUser);
        });

        if (score > user.getHighestScore()) {
            user.setHighestScore(score);
        }
        if (combo > user.getBestCombo()) {
            user.setBestCombo(combo);
        }
        user.setGamesPlayed(user.getGamesPlayed() + 1);
        user.setRankLevel(1 + (user.getHighestScore() / 500));

        return userRepository.save(user);
    }

    public List<User> getLeaderboard() {
        return userRepository.findTop10ByOrderByHighestScoreDesc();
    }

    public User updateProfile(String username, String newUsername, String newPassword) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (newUsername != null && !newUsername.isBlank() && !newUsername.equals(username)) {
            if (userRepository.findByUsername(newUsername).isPresent()) {
                throw new RuntimeException("Username is already taken");
            }
            user.setUsername(newUsername);
        }

        if (newPassword != null && !newPassword.isBlank()) {
            user.setPassword(passwordEncoder.encode(newPassword));
        }

        return userRepository.save(user);
    }

    public void resetLeaderboard() {
        List<User> allUsers = userRepository.findAll();
        for (User u : allUsers) {
            u.setHighestScore(0);
            u.setBestCombo(0);
            u.setGamesPlayed(0);
            u.setRankLevel(1);
        }
        userRepository.saveAll(allUsers);
    }
}