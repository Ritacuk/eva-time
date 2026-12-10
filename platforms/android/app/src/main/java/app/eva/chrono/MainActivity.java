package app.eva.chrono;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
 @Override public void onCreate(Bundle savedInstanceState){registerPlugin(ClockPlatform.class);super.onCreate(savedInstanceState);getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){@Override public void handleOnBackPressed(){if(getBridge()!=null)getBridge().getWebView().evaluateJavascript("window.dispatchEvent(new Event('platform-back'))",null);else finish();}});}
 @Override public void onPause(){getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);super.onPause();}
 @Override public void onResume(){super.onResume();if(ClockPlatform.awakeRequested)getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);}
}
