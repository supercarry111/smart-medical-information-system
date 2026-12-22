package medical.catalog;

import org.springframework.web.multipart.MultipartFile;
import javax.imageio.ImageIO;
import java.io.*;
import java.nio.file.*;
import java.util.*;

final class DrugImages {
    private final Path root;
    DrugImages(Path root){this.root=root;}
    String write(MultipartFile part) throws IOException {
        if(part.isEmpty() || part.getSize()>5242880) throw new IllegalArgumentException();
        byte[] bytes=part.getBytes();
        String ext;
        try(var stream=ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))){
            var readers=ImageIO.getImageReaders(stream);
            if(!readers.hasNext()) throw new IllegalArgumentException();
            var reader=readers.next();
            try {
                ext=switch(reader.getFormatName().toLowerCase(Locale.ROOT)){
                    case "jpeg","jpg" -> ".jpg";
                    case "png" -> ".png";
                    default -> throw new IllegalArgumentException();
                };
                String mime=part.getContentType();
                String expected=ext.equals(".jpg")?"image/jpeg":"image/png";
                if(mime!=null && !mime.equalsIgnoreCase("application/octet-stream") && !expected.equalsIgnoreCase(mime))
                    throw new IllegalArgumentException();
                reader.setInput(stream);
                if((long)reader.getWidth(0)*reader.getHeight(0)>24000000L) throw new IllegalArgumentException();
                reader.read(0);
            } catch(IOException e){throw new IllegalArgumentException(e);}
            finally {reader.dispose();}
        }
        String path="drugs/"+UUID.randomUUID()+ext;
        Files.createDirectories(root.resolve("drugs"));
        try {Files.write(root.resolve(path),bytes,StandardOpenOption.CREATE_NEW);}
        catch(FileAlreadyExistsException e){throw e;}
        catch(IOException e){remove(path);throw e;}
        return path;
    }
    void remove(String path){
        if(path==null || !path.matches("drugs/[0-9a-f-]{36}[.](jpg|png)")) return;
        try {Files.deleteIfExists(root.resolve(path));}
        catch(IOException e){System.getLogger("medical.catalog").log(System.Logger.Level.WARNING,"图片待清理 "+path);}
    }
}
