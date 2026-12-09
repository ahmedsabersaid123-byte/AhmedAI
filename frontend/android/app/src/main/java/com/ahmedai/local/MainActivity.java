package com.ahmedai.local;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.ahmedai.local.llama.AhmedLlamaPlugin;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Local plugin: must be registered before super.onCreate() initialises the bridge.
        registerPlugin(AhmedLlamaPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
