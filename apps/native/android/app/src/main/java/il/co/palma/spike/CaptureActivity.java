// @palma-gap connect.android-capture
package il.co.palma.spike;
import android.app.Activity;
import android.app.AlertDialog;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import java.time.Instant;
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
    private boolean protectedCapture=true;
    private boolean foreground=false;
    private Button protection,noticeSettings;
    private LinearLayout captureNotice;
    private TextView noticeText,queueStatus;
    private CaptureReportQueue reportQueue;
    private final java.util.ArrayDeque<String> policyEvents=new java.util.ArrayDeque<>();
    private AlertDialog captureDialog;
    private int observedCount=0;
    private String latestObserved="";
    private final Handler captureTimer=new Handler(Looper.getMainLooper());
    private final Runnable restoreProtection=()->setCaptureProtection(true);
    private Activity.ScreenCaptureCallback captureCallback;
    private volatile boolean dead;
    private Uri source;
    private FixtureStore store;
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        store=new FixtureStore(this);
        reportQueue=new CaptureReportQueue(new File(getNoBackupFilesDir(),"capture-reports-test.tsv"));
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
        protection=new Button(this);content.addView(protection);
        protection.setOnClickListener(v->captureSettings());
        captureNotice=new LinearLayout(this);captureNotice.setOrientation(LinearLayout.VERTICAL);
        noticeText=new TextView(this);noticeText.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);captureNotice.addView(noticeText);
        Button exportNotice=new Button(this);exportNotice.setText(R.string.capture_export);exportNotice.setOnClickListener(v->exportTestReceipt());captureNotice.addView(exportNotice);
        noticeSettings=new Button(this);noticeSettings.setText(R.string.capture_settings);noticeSettings.setOnClickListener(v->captureSettings());captureNotice.addView(noticeSettings);
        Button dismissNotice=new Button(this);dismissNotice.setText(android.R.string.cancel);dismissNotice.setOnClickListener(v->captureNotice.setVisibility(View.GONE));captureNotice.addView(dismissNotice);
        captureNotice.setVisibility(View.GONE);content.addView(captureNotice);
        queueStatus=new TextView(this);queueStatus.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);content.addView(queueStatus);
        refreshQueue();
        setCaptureProtection(true);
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
    private void setCaptureProtection(boolean enabled){
        boolean previous=protectedCapture;
        protectedCapture=enabled;
        captureTimer.removeCallbacks(restoreProtection);
        if(enabled)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else {
            if(!foreground){protectedCapture=true;getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);}
            else{getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                captureTimer.postDelayed(restoreProtection,15*60*1000L);}
        }
        if(previous!=protectedCapture){
            policyEvents.addLast(Instant.now()+" policy."+(protectedCapture?"enabled":"disabled"));
            while(policyEvents.size()>100)policyEvents.removeFirst();
        }
        if(protection!=null)protection.setText(protectedCapture?R.string.capture_settings:R.string.capture_enable);
        if(noticeSettings!=null)noticeSettings.setVisibility(protectedCapture?View.VISIBLE:View.GONE);
    }
    private void dismissCaptureDialog(){
        if(captureDialog!=null){captureDialog.dismiss();captureDialog=null;}
    }
    private void captureSettings(){
        if(!foreground)return;
        if(!protectedCapture){setCaptureProtection(true);return;}
        dismissCaptureDialog();
        captureDialog=new AlertDialog.Builder(this).setTitle(R.string.capture_first)
            .setMessage(R.string.capture_risk).setNegativeButton(android.R.string.cancel,null)
            .setPositiveButton(R.string.capture_continue,(d,w)->{
                if(!foreground)return;
                captureDialog=new AlertDialog.Builder(this).setTitle(R.string.capture_second)
                    .setMessage(R.string.capture_confirm_text).setNegativeButton(android.R.string.cancel,null)
                    .setPositiveButton(R.string.capture_disable,(dialog,which)->{if(foreground)setCaptureProtection(false);}).create();
                captureDialog.show();
            }).create();
        captureDialog.show();
    }
    private void observedCapture(){
        if(!foreground||dead)return;
        observedCount++;
        Instant observed=Instant.now();latestObserved=observed.toString();
        java.util.UUID request=java.util.UUID.randomUUID();
        queueStatus.setText(R.string.capture_queue_pending);
        WORK.execute(()->{try{int n=reportQueue.append(request,observed);runOnUiThread(()->{if(!dead)queueStatus.setText(getString(R.string.capture_queue_count,n));});}catch(Exception ex){runOnUiThread(()->{if(!dead)queueStatus.setText(R.string.capture_queue_failed);});}});
        // OS callback report only. Reuse one inline notice; never interrupt a confirmation or steal focus.
        noticeText.setText(R.string.capture_report_message);
        noticeSettings.setVisibility(protectedCapture?View.VISIBLE:View.GONE);
        captureNotice.setVisibility(View.VISIBLE);
    }
    private void refreshQueue(){
        WORK.execute(()->{try{int n=reportQueue.snapshot().size();runOnUiThread(()->{if(!dead)queueStatus.setText(getString(R.string.capture_queue_count,n));});}catch(Exception ex){runOnUiThread(()->{if(!dead)queueStatus.setText(R.string.capture_queue_failed);});}});
    }
    private void exportTestReceipt(){
        if(!foreground||observedCount==0)return;
        // The explicit share action hands off a synthetic metadata receipt, not the screenshot.
        String receipt="Palma native test fixture / client-reported screenshot callback\n"
            +"Count: "+observedCount+"\nLast observed (device clock): "+latestObserved
            +"\nLocal policy changes (bounded test history):\n"+String.join("\n",policyEvents)
            +"\nNo case, image, server receipt or delivery confirmation.";
        Intent i=new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,receipt);
        startActivity(Intent.createChooser(i,getString(R.string.capture_export)));
    }
    @Override protected void onStart(){
        super.onStart();foreground=true;
        if(Build.VERSION.SDK_INT>=34){
            captureCallback=()->observedCapture();
            registerScreenCaptureCallback(getMainExecutor(),captureCallback);
        }
    }
    @Override protected void onStop(){
        foreground=false;dismissCaptureDialog();setCaptureProtection(true);
        if(captureNotice!=null)captureNotice.setVisibility(View.GONE);
        if(Build.VERSION.SDK_INT>=34&&captureCallback!=null){
            unregisterScreenCaptureCallback(captureCallback);captureCallback=null;
        }
        super.onStop();
    }
    @Override protected void onDestroy(){dead=true;captureTimer.removeCallbacks(restoreProtection);super.onDestroy();}
}
