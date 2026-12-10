package app.eva.chrono;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.util.Base64;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import androidx.core.view.WindowCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.OutputStream;

@CapacitorPlugin(name="ClockPlatform")
public class ClockPlatform extends Plugin {
 private OutputStream output; private Uri exportedUri;
 static boolean awakeRequested=false;
 @PluginMethod public void keepAwake(PluginCall call){boolean enabled=Boolean.TRUE.equals(call.getBoolean("enabled",false));awakeRequested=enabled;getActivity().runOnUiThread(()->{if(enabled)getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);call.resolve(new JSObject().put("enabled",enabled));});}
 @PluginMethod public void fullscreen(PluginCall call){getActivity().runOnUiThread(()->{WindowInsetsControllerCompat controller=WindowCompat.getInsetsController(getActivity().getWindow(),getActivity().getWindow().getDecorView());WindowInsetsCompat insets=ViewCompat.getRootWindowInsets(getActivity().getWindow().getDecorView());boolean enabled=call.hasOption("enabled")?Boolean.TRUE.equals(call.getBoolean("enabled",true)):(insets==null||(insets.isVisible(WindowInsetsCompat.Type.statusBars())||insets.isVisible(WindowInsetsCompat.Type.navigationBars())));if(enabled){controller.hide(WindowInsetsCompat.Type.systemBars());controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);}else controller.show(WindowInsetsCompat.Type.systemBars());call.resolve();});}
 @PluginMethod public void orientation(PluginCall call){getActivity().runOnUiThread(()->{getActivity().setRequestedOrientation(Boolean.TRUE.equals(call.getBoolean("landscape",false))?ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE:ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);call.resolve();});}
 @PluginMethod public void exit(PluginCall call){getActivity().runOnUiThread(()->getActivity().finish());call.resolve();}
 @PluginMethod public void beginBackup(PluginCall call){Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("application/octet-stream");intent.putExtra(Intent.EXTRA_TITLE,call.getString("name","eva-chrono-1.1.0.evabackup"));startActivityForResult(call,intent,"backupDestination");}
 @ActivityCallback private void backupDestination(PluginCall call,ActivityResult result){if(call==null)return;if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null||result.getData().getData()==null){call.reject("已取消导出");return;}try{exportedUri=result.getData().getData();output=getContext().getContentResolver().openOutputStream(exportedUri,"wt");call.resolve();}catch(Exception e){call.reject("无法写入备份",e);}}
 @PluginMethod public synchronized void writeBackup(PluginCall call){try{if(output==null)throw new Exception("没有导出会话");String data=call.getString("data","");if(data.length()>1500000)throw new Exception("分块过大");output.write(Base64.decode(data,Base64.DEFAULT));call.resolve();}catch(Exception e){call.reject("备份写入失败",e);}}
 @PluginMethod public synchronized void finishBackup(PluginCall call){try{if(output!=null){output.flush();output.close();output=null;}call.resolve();}catch(Exception e){call.reject("备份保存失败",e);}}
 @Override protected void handleOnDestroy(){try{if(output!=null)output.close();}catch(Exception ignored){}output=null;}
}
