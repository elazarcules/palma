import il.co.palma.spike.FixtureCheck;
import java.nio.file.*;
import java.io.*;
import java.util.Arrays;
public class FixtureCheckTest {
    static void denied(byte[] bytes,byte[] expected)throws Exception {
        try {FixtureCheck.verify(new ByteArrayInputStream(bytes),expected);}
        catch(IOException e){return;}throw new AssertionError("unexpected acceptance");
    }
    public static void main(String[] args)throws Exception {
        byte[] expected=Files.readAllBytes(Path.of(args[0]));
        FixtureCheck.verify(new ByteArrayInputStream(expected),expected);
        denied(new byte[0],expected);denied(Arrays.copyOf(expected,expected.length-1),expected);
        denied(Arrays.copyOf(expected,expected.length+1),expected);
        byte[] other=expected.clone();other[3]^=1;denied(other,expected);
        denied(new byte[65536],expected);
        System.out.println("Exact fixture boundary verified");
    }
}
