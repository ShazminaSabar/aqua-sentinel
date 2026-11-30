package com.aquasentinel.backend.controller;

import com.aquasentinel.backend.model.User;
import com.aquasentinel.backend.service.UserService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController // Tells Spring this class handles REST API requests and returns JSON
@RequestMapping("/api/auth") // Sets the base URL path prefix for all endpoints in this controller
public class AuthController {

    private final UserService userService;

    // Constructor Injection: Automatically links the UserService manager class
    public AuthController(UserService userService) {
        this.userService = userService;
    }

    // Handles POST requests to register a new user
    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody User user, HttpServletResponse response) {
        try {
            // Assign ADMIN role automatically if username starts with "admin_" for demonstration
            if (user.getUsername().toLowerCase().startsWith("admin_")) {
                user.setRole("ADMIN");
            } else {
                user.setRole("PLAYER");
            }

            User savedUser = userService.registerUser(user);
            issueSessionCookies(response, savedUser);
            return ResponseEntity.ok(savedUser);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // Handles POST requests for user login
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody User loginRequest, HttpServletResponse response) {
        Optional<User> userOpt = userService.loginUser(loginRequest.getUsername(), loginRequest.getPassword());

        if (userOpt.isPresent()) {
            User user = userOpt.get();
            issueSessionCookies(response, user);
            return ResponseEntity.ok(user);
        }
        return ResponseEntity.status(401).body(Map.of("error", "Invalid callsign or access code"));
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletResponse response) {
        Cookie userCookie = new Cookie("aqua_user", "");
        userCookie.setPath("/");
        userCookie.setMaxAge(0); // Immediately expires cookie

        Cookie roleCookie = new Cookie("aqua_role", "");
        roleCookie.setPath("/");
        roleCookie.setMaxAge(0);

        response.addCookie(userCookie);
        response.addCookie(roleCookie);
        return ResponseEntity.ok(Map.of("message", "Session cookies cleared"));
    }

    // Helper method to issue Virtual Identity HTTP Cookies
    private void issueSessionCookies(HttpServletResponse response, User user) {
        Cookie userCookie = new Cookie("aqua_user", user.getUsername());
        userCookie.setPath("/");
        userCookie.setMaxAge(86400); // 24 hours
        userCookie.setHttpOnly(false); // Readable by frontend JS for HUD display

        Cookie roleCookie = new Cookie("aqua_role", user.getRole());
        roleCookie.setPath("/");
        roleCookie.setMaxAge(86400);
        roleCookie.setHttpOnly(false);

        response.addCookie(userCookie);
        response.addCookie(roleCookie);
    }
}