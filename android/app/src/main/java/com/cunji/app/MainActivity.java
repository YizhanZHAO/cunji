package com.cunji.app;

import android.os.Bundle;

import com.cunji.app.overlay.CunjiOverlayPlugin;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CunjiOverlayPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
