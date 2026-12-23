package il.co.palma.spike;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;

// Fixture-only durable metadata queue. No pixels, user identity, case, network or credentials.
// Single process writer (activity serial executor). Never discard an unacknowledged row.
public final class CaptureReportQueue {
    public static final int CAPACITY=100;
    private final File file;
    public CaptureReportQueue(File file){this.file=file;}
    public synchronized List<String> snapshot() throws IOException {
        if(!file.exists())return new ArrayList<>();
        if(file.length()>16384)throw new IOException("queue size invalid");
        List<String> lines=Files.readAllLines(file.toPath(),StandardCharsets.UTF_8);
        if(lines.size()>CAPACITY)throw new IOException("queue capacity invalid");
        Set<UUID> ids=new HashSet<>();
        try {
            for(String line:lines){
                String[] fields=line.split("\\t",-1);
                if(fields.length!=2)throw new IllegalArgumentException();
                UUID id=UUID.fromString(fields[0]);Instant t=Instant.parse(fields[1]);
                if(!id.toString().equals(fields[0])||!t.toString().equals(fields[1])||!ids.add(id))throw new IllegalArgumentException();
            }
        }catch(RuntimeException ex){throw new IOException("queue invalid",ex);}
        return lines;
    }
    public synchronized int append(UUID id,Instant observed) throws IOException {
        Objects.requireNonNull(id);Objects.requireNonNull(observed);
        List<String> lines=snapshot();String row=id+"\t"+observed;
        for(String line:lines)if(line.startsWith(id+"\t")){
            if(!line.equals(row))throw new IOException("report conflict");
            return lines.size();
        }
        if(lines.size()>=CAPACITY)throw new IOException("queue full; reports not discarded");
        lines.add(row);
        File tmp=new File(file.getParentFile(),file.getName()+".tmp");
        try{
            try(FileOutputStream out=new FileOutputStream(tmp)){
                out.write((String.join("\n",lines)+"\n").getBytes(StandardCharsets.UTF_8));out.getFD().sync();
            }
            Files.move(tmp.toPath(),file.toPath(),StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
        }finally{Files.deleteIfExists(tmp.toPath());}
        return lines.size();
    }
}
