package il.co.palma.spike;
import java.io.InputStream;
import java.io.IOException;
import java.io.ByteArrayOutputStream;
import java.security.MessageDigest;

// Explicit bounded read, compatible with minSdk 28 (no newer InputStream convenience APIs).
public final class FixtureCheck {
    private FixtureCheck() {}
    static byte[] readBounded(InputStream input,int limit)throws IOException {
        if(input==null||limit<1||limit>65700)throw new IOException("invalid input");
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        byte[] buffer=new byte[4096];
        while(out.size()<limit){
            int n=input.read(buffer,0,Math.min(buffer.length,limit-out.size()));
            if(n<0)break;
            if(n==0){int b=input.read();if(b<0)break;out.write(b);}
            else out.write(buffer,0,n);
        }
        return out.toByteArray();
    }
    public static void verify(InputStream input,byte[] expected)throws IOException {
        if(expected==null||expected.length==0||expected.length>65536)throw new IOException("fixture unavailable");
        if(!MessageDigest.isEqual(readBounded(input,expected.length+1),expected))
            throw new IOException("not the fixture");
    }
}
