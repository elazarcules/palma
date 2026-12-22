package il.co.palma.spike;
import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.util.concurrent.*;

// Lightweight OS-owned entry point. No full shell, network permission, parser, or AI.
public final class CaptureActivity extends Activity {
    private static final ExecutorService WORK=Executors.newSingleThreadExecutor();
    private TextView status;
    private Button save,clear,close;
    private boolean busy;
    private volatile boolean dead;
    private Uri source;
    private FixtureStore store;
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        store=new FixtureStore(this);
        LinearLayout content=new LinearLayout(this);content.setOrientation(LinearLayout.VERTICAL);
        int p=(int)(24*getResources().getDisplayMetrics().density);content.setPadding(p,p,p,p);
        ScrollView scroll=new ScrollView(this);scroll.addView(content);setContentView(scroll);
        scroll.setOnApplyWindowInsetsListener((v,insets)->{v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());return insets;});
        TextView title=new TextView(this);title.setText(R.string.title);title.setTextSize(24);content.addView(title);
        for(int id:new int[]{R.string.scope,R.string.explanation}){TextView t=new TextView(this);t.setText(id);t.setTextSize(16);content.addView(t);}
        status=new TextView(this);status.setTextSize(16);status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);content.addView(status);
        save=new Button(this);save.setText(R.string.save);content.addView(save);
        clear=new Button(this);clear.setText(R.string.clear);content.addView(clear);
        close=new Button(this);close.setText(R.string.close);content.addView(close);
        source=source(getIntent());
        save.setOnClickListener(v->run(true,false));
        clear.setOnClickListener(v->run(false,true));close.setOnClickListener(v->finish());
        run(false,false);
    }
    @SuppressWarnings("deprecation") private Uri source(Intent i){
        try {
            if (!Intent.ACTION_SEND.equals(i.getAction()) || !"application/pdf".equals(i.getType())) return null;
            Uri u=i.getParcelableExtra(Intent.EXTRA_STREAM);
            ClipData clip=i.getClipData();
            if(clip!=null){
                if(clip.getItemCount()!=1)return null;
                Uri alt=clip.getItemAt(0).getUri();
                if(alt==null || (u!=null&&!u.equals(alt)))return null;
                u=alt;
            }
            if(u==null||!"content".equals(u.getScheme())||u.getAuthority()==null)return null;
            return u;
        } catch(RuntimeException e){return null;}
    }
    private void run(boolean staging,boolean discard){
        if(busy||dead)return;busy=true;save.setEnabled(false);clear.setEnabled(false);status.setText(R.string.working);
        final Uri uri=source;
        WORK.execute(()->{
            int result=R.string.failed;
            try(InputStream fixture=getAssets().open("palma-test.pdf")){
                byte[] expected=FixtureCheck.readBounded(fixture,65537);
                if(expected.length==0||expected.length>65536)throw new IOException("fixture unavailable");
                if(discard){store.clear();result=store.read(expected)==null?R.string.empty:R.string.failed;}
                else if(staging){
                    if(uri==null||dead)throw new IOException("no source");
                    String type=getContentResolver().getType(uri);
                    if(type!=null&&!"application/pdf".equals(type))throw new IOException("wrong type");
                    try(InputStream in=getContentResolver().openInputStream(uri)){FixtureCheck.verify(in,expected);}
                    if(dead)throw new IOException("closed");
                    store.stage(expected);result=R.string.stored;
                }else{
                    result=store.read(expected)!=null?R.string.stored:Intent.ACTION_SEND.equals(getIntent().getAction())&&uri==null?R.string.invalid:R.string.empty;
                }
            }catch(Exception e){result=R.string.failed;}
            final int message=result;runOnUiThread(()->{if(dead)return;busy=false;status.setText(message);save.setEnabled(source!=null);clear.setEnabled(true);});
        });
    }
    @Override protected void onDestroy(){dead=true;super.onDestroy();}
}
