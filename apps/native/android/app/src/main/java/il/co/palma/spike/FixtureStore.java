package il.co.palma.spike;
import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.UUID;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

// A single fixture-only slot; no user/account data, no network, no general queue.
final class FixtureStore {
    private final AtomicFile file;
    private static final String ALIAS = "palma.fixture.spike.v1";
    private static final byte[] AAD = "palma-fixture-v1".getBytes(StandardCharsets.US_ASCII);
    FixtureStore(Context c) { file = new AtomicFile(new File(c.getNoBackupFilesDir(), "capture-test.enc")); }
    private javax.crypto.SecretKey key(boolean create) throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        if (ks.containsAlias(ALIAS)) return (SecretKey)ks.getKey(ALIAS,null);
        if (!create) throw new IOException("key unavailable");
        KeyGenerator gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).build());
        return gen.generateKey();
    }
    synchronized String read(byte[] expected) throws Exception {
        byte[] encoded;
        try (InputStream in=file.openRead()) { encoded=FixtureCheck.readBounded(in,expected.length+128); }
        catch (FileNotFoundException e) { if (!file.getBaseFile().exists()) return null; throw e; }
        if(encoded.length != 1+12+36+expected.length+16 || encoded[0]!=1) throw new IOException("invalid receipt");
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,encoded,1,12)); c.updateAAD(AAD);
        byte[] plain=c.doFinal(encoded,13,encoded.length-13);
        String id=new String(plain,0,36,StandardCharsets.US_ASCII);
        UUID.fromString(id);
        if (!MessageDigest.isEqual(Arrays.copyOfRange(plain,36,plain.length),expected)) throw new IOException("wrong fixture");
        return id;
    }
    synchronized String stage(byte[] expected) throws Exception {
        String previous=read(expected); if(previous!=null)return previous;
        String id=UUID.randomUUID().toString();
        ByteArrayOutputStream plain=new ByteArrayOutputStream();plain.write(id.getBytes(StandardCharsets.US_ASCII));plain.write(expected);
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key(true));c.updateAAD(AAD);
        byte[] iv=c.getIV(),sealed=c.doFinal(plain.toByteArray());if(iv.length!=12)throw new IOException("unexpected iv");
        FileOutputStream out=file.startWrite();
        try{out.write(1);out.write(iv);out.write(sealed);out.getFD().sync();file.finishWrite(out);}
        catch(Exception e){file.failWrite(out);throw e;}
        if(!id.equals(read(expected)))throw new IOException("receipt verification failed");
        return id;
    }
    synchronized void clear(){ file.delete(); }
}
