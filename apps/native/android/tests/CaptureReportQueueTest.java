import il.co.palma.spike.CaptureReportQueue;
import java.io.*;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;
public class CaptureReportQueueTest {
 public static void main(String[] args)throws Exception{
  Path dir=Files.createTempDirectory("palma-queue");File f=dir.resolve("queue.tsv").toFile();
  CaptureReportQueue q=new CaptureReportQueue(f);UUID id=UUID.randomUUID();Instant t=Instant.parse("2026-12-22T10:00:00Z");
  if(q.append(id,t)!=1||q.append(id,t)!=1||new CaptureReportQueue(f).snapshot().size()!=1)throw new AssertionError("durability or retry");
  boolean conflict=false;try{q.append(id,t.plusSeconds(1));}catch(IOException expected){conflict=true;}if(!conflict)throw new AssertionError("conflict");
  for(int i=1;i<CaptureReportQueue.CAPACITY;i++)q.append(UUID.randomUUID(),t);
  boolean full=false;try{q.append(UUID.randomUUID(),t);}catch(IOException expected){full=true;}
  if(!full||q.snapshot().size()!=CaptureReportQueue.CAPACITY)throw new AssertionError("overflow");
  Files.writeString(f.toPath(),"corrupt\n");boolean corrupt=false;try{q.append(UUID.randomUUID(),t);}catch(IOException expected){corrupt=true;}
  if(!corrupt||!Files.readString(f.toPath()).equals("corrupt\n"))throw new AssertionError("corruption overwritten");
  Files.delete(f.toPath());Files.delete(dir);
 }
}
