package medical.catalog;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import javax.servlet.http.HttpServletRequest;
import java.nio.file.*;

@RestController
public class ImageController {
    private final Path root;
    public ImageController(@Value("${medical.upload-root}") String root){this.root=Path.of(root);}

    @GetMapping("/uploads/drugs/{name:.+}")
    public ResponseEntity<?> read(HttpServletRequest req,@PathVariable String name){
        if(req.getUserPrincipal()==null) return ResponseEntity.status(401).build();
        if(!req.isUserInRole("ADMIN")&&!req.isUserInRole("DOCTOR")) return ResponseEntity.status(403).build();
        if(!name.matches("[0-9a-f-]{36}[.](jpg|png)")) return ResponseEntity.notFound().build();
        var path=root.resolve("drugs").resolve(name);
        if(!Files.isRegularFile(path,LinkOption.NOFOLLOW_LINKS)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).header("X-Content-Type-Options","nosniff")
            .contentType(name.endsWith(".jpg")?MediaType.IMAGE_JPEG:MediaType.IMAGE_PNG)
            .body(new FileSystemResource(path));
    }
}
