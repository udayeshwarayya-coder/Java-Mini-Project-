import type { ProjectFile } from '../types';

export const JAVA_DEPLOY_FILES: ProjectFile[] = [
  {
    path: 'Dockerfile.vercel',
    layer: 'config',
    language: 'yaml',
    summary: 'Multi-stage Java 17 Maven Dockerfile listening on PORT env var with non-root user.',
    content: `# ============================================================================
# Stage 1: Build the Spring Boot JAR with Maven + Java 17
# ============================================================================
FROM maven:3.9.9-eclipse-temurin-17-alpine AS builder
WORKDIR /build

# Cache Maven dependencies first for faster rebuilds
COPY pom.xml .
RUN mvn -B dependency:go-offline

# Copy source code and package runnable JAR
COPY src ./src
RUN mvn -B clean package -DskipTests

# ============================================================================
# Stage 2: Minimal Java 17 JRE runtime image
# ============================================================================
FROM eclipse-temurin:17-jre-alpine AS runtime
WORKDIR /app

# Create a non-root user for safe container execution
RUN addgroup -S spring && adduser -S spring -G spring
USER spring

COPY --from=builder /build/target/*.jar app.jar

ENV PORT=8080
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Djava.security.egd=file:/dev/./urandom"
EXPOSE 8080

# Always bind to the PORT environment variable injected by the hosting platform
CMD ["sh", "-c", "exec java $JAVA_OPTS -Dserver.port=\${PORT:-8080} -jar app.jar"]
`,
  },
  {
    path: '.dockerignore',
    layer: 'config',
    language: 'env',
    summary: 'Excludes secrets, build outputs, IDE files, and logs from Docker builds.',
    content: `.git
.gitignore
.env
.env.*
!.env.example
target/
*.log
*.iml
.idea/
.vscode/
.DS_Store
node_modules/
README.md
database/
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/config/StatelessTokenService.java',
    layer: 'config',
    language: 'java',
    summary: 'Zero-dependency HMAC-SHA256 stateless token signer/verifier surviving restarts and scaling.',
    content: `package in.edu.vtu.deptreport.config;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;

public class StatelessTokenService {

    private static final String HMAC_ALGO = "HmacSHA256";
    private static final long TTL_SECONDS = 8L * 60L * 60L; // 8 hours

    private final byte[] secretBytes;

    public StatelessTokenService(String envSecret, String adminPasswordFallback) {
        try {
            MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
            String seed = (envSecret != null && envSecret.trim().length() >= 16)
                    ? envSecret.trim()
                    : "vtu-dept-report:" + adminPasswordFallback;
            this.secretBytes = sha256.digest(seed.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("Could not initialize stateless token signer.", ex);
        }
    }

    public String issueToken(String username, String role) {
        long exp = Instant.now().getEpochSecond() + TTL_SECONDS;
        String payload = username + "|" + role + "|" + exp;
        String encodedPayload = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payload.getBytes(StandardCharsets.UTF_8));
        String signature = sign(encodedPayload);
        return encodedPayload + "." + signature;
    }

    public Optional<VerifiedUser> verifyToken(String token) {
        if (token == null || !token.contains(".")) {
            return Optional.empty();
        }
        String[] parts = token.split("\\\\.");
        if (parts.length != 2) {
            return Optional.empty();
        }
        String expectedSig = sign(parts[0]);
        if (!MessageDigest.isEqual(
                expectedSig.getBytes(StandardCharsets.UTF_8),
                parts[1].getBytes(StandardCharsets.UTF_8))) {
            return Optional.empty();
        }
        try {
            String decoded = new String(
                    Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8);
            String[] fields = decoded.split("\\\\|");
            if (fields.length != 3) {
                return Optional.empty();
            }
            long exp = Long.parseLong(fields[2]);
            if (Instant.now().getEpochSecond() > exp) {
                return Optional.empty();
            }
            return Optional.of(new VerifiedUser(fields[0], fields[1]));
        } catch (RuntimeException ex) {
            return Optional.empty();
        }
    }

    private String sign(String data) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGO);
            mac.init(new SecretKeySpec(secretBytes, HMAC_ALGO));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (Exception ex) {
            throw new IllegalStateException("HMAC signing failed.", ex);
        }
    }

    public record VerifiedUser(String username, String role) {}
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/config/StatelessAuthFilter.java',
    layer: 'config',
    language: 'java',
    summary: 'Servlet filter authenticating every request purely from the signed HttpOnly cookie.',
    content: `package in.edu.vtu.deptreport.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

public class StatelessAuthFilter extends OncePerRequestFilter {

    private final StatelessTokenService tokenService;

    public StatelessAuthFilter(StatelessTokenService tokenService) {
        this.tokenService = tokenService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        if (SecurityContextHolder.getContext().getAuthentication() == null) {
            Cookie[] cookies = request.getCookies();
            if (cookies != null) {
                for (Cookie cookie : cookies) {
                    if (SecurityConfig.AUTH_COOKIE_NAME.equals(cookie.getName())) {
                        tokenService.verifyToken(cookie.getValue()).ifPresent(user -> {
                            UsernamePasswordAuthenticationToken auth =
                                    new UsernamePasswordAuthenticationToken(
                                            user.username(),
                                            null,
                                            List.of(new SimpleGrantedAuthority(user.role())));
                            SecurityContextHolder.getContext().setAuthentication(auth);
                        });
                        break;
                    }
                }
            }
        }

        filterChain.doFilter(request, response);
    }
}
`,
  },
];
