import React, { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "../supabaseClient";

const SettingsContext = createContext(null);

export function useSettings() {
  return useContext(SettingsContext);
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState({
    companyName: "إتقان - ITQan",
    logoUrl: "https://raw.githubusercontent.com/google/material-design-icons/master/png/action/build/2x_web/ic_build_black_48dp.png",
    faviconUrl: ""
  });

  const fetchSettings = async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase.from("settings").select("*").limit(1);
      if (!error && data && data[0]) {
        setSettings({
          companyName: data[0].company_name || "إتقان - ITQan",
          logoUrl: data[0].logo_url || "https://raw.githubusercontent.com/google/material-design-icons/master/png/action/build/2x_web/ic_build_black_48dp.png",
          faviconUrl: data[0].favicon_url || ""
        });
      } else {
        const local = localStorage.getItem("itqan_settings");
        if (local) {
          try {
            setSettings(JSON.parse(local));
          } catch (e) {
            console.error("Error parsing local settings:", e);
          }
        }
      }
    } catch (e) {
      console.warn("Settings fetch bypassed:", e);
    }
  };

  const updateSettings = async (newSettings) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    localStorage.setItem("itqan_settings", JSON.stringify(updated));

    if (supabase) {
      try {
        const { data, error } = await supabase.from("settings").select("id").limit(1);
        if (!error && data && data[0]) {
          await supabase.from("settings").update({
            company_name: updated.companyName,
            logo_url: updated.logoUrl,
            favicon_url: updated.faviconUrl
          }).eq("id", data[0].id);
        } else if (!error) {
          await supabase.from("settings").insert({
            company_name: updated.companyName,
            logo_url: updated.logoUrl,
            favicon_url: updated.faviconUrl
          });
        }
      } catch (err) {
        console.warn("Could not save settings to Supabase, saved locally:", err);
      }
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  useEffect(() => {
    if (settings.companyName) {
      document.title = settings.companyName;
    }
    if (settings.faviconUrl) {
      let link = document.querySelector("link[rel~='icon']");
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.getElementsByTagName("head")[0].appendChild(link);
      }
      link.href = settings.faviconUrl;
    }
  }, [settings.faviconUrl, settings.companyName]);

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, fetchSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}
