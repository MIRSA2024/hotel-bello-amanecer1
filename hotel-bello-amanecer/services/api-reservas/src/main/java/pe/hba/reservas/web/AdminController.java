package pe.hba.reservas.web;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import pe.hba.reservas.repo.ReservaRepository;

/** Consultas del administrador. Sin ADMIN_PASSWORD configurada, el acceso queda deshabilitado. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final ReservaRepository repo;
    private final byte[] clave;

    public AdminController(ReservaRepository repo, @Value("${ADMIN_PASSWORD:}") String clave) {
        this.repo = repo;
        this.clave = clave.getBytes(StandardCharsets.UTF_8);
    }

    @GetMapping("/reservas")
    public List<ReservaController.ReservaDto> reservas(
            @RequestHeader(value = "X-Admin-Key", defaultValue = "") String enviada) {
        if (clave.length == 0 || !MessageDigest.isEqual(clave, enviada.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return repo.findAll(PageRequest.of(0, 100, Sort.by(Sort.Direction.DESC, "creadaEn")))
                .map(ReservaController.ReservaDto::de).getContent();
    }
}
