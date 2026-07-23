import React, { useState } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Register from "./pages/Register";
import { ToastProvider } from "./components/Toast";
import { NotificationProvider } from "./components/NotificationProvider";
import { supabase } from "./supabaseClient";

import { SettingsProvider } from "./components/SettingsContext";

if (supabase) {
  console.info("[App] Supabase client initialized");
}

import { useAuth } from "./components/AuthContext";

function NavigateToRoleDashboard() {
  const { role } = useAuth();
  const basePath = role === "admin" ? "/admin/dashboard" : role === "technician" ? "/tech/dashboard" : "/customer/dashboard";
  return <Navigate to={`${basePath}/home`} replace />;
}

export default function App() {
  const { user, role, userName, loading, logout } = useAuth();
  const isAuthenticated = !!user || localStorage.getItem("isAuthenticated") === "true";
  const defaultHome = role === "admin" ? "/admin/dashboard/home" : role === "technician" ? "/tech/dashboard/home" : "/customer/dashboard/home";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 font-tajawal select-none" dir="rtl">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-slate-200 border-t-corporate-blue rounded-full animate-spin"></div>
          <span className="text-xs font-bold text-slate-500">جاري تحميل بيانات النظام...</span>
        </div>
      </div>
    );
  }

  return (
    <ToastProvider>
      <SettingsProvider>
        <NotificationProvider>
          <Routes>
            <Route
              path="/login"
              element={
                isAuthenticated ? <Navigate to={defaultHome} replace /> : <Login />
              }
            />
            <Route
              path="/register"
              element={
                isAuthenticated ? <Navigate to={defaultHome} replace /> : <Register onRegistered={() => window.location.href = '/login'} />
              }
            />
            <Route
              path="/"
              element={
                isAuthenticated ? (
                  <Navigate to={defaultHome} replace />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            
            {/* Direct Role Redirects */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard/home" replace />} />
            <Route path="/tech" element={<Navigate to="/tech/dashboard/home" replace />} />
            <Route path="/customer" element={<Navigate to="/customer/dashboard/home" replace />} />

            <Route
              path="/admin/dashboard/*"
              element={
                isAuthenticated && role === "admin" ? (
                  <Dashboard onLogout={logout} role={role} userName={userName} user={user} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/tech/dashboard/*"
              element={
                isAuthenticated && role === "technician" ? (
                  <Dashboard onLogout={logout} role={role} userName={userName} user={user} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/customer/dashboard/*"
              element={
                isAuthenticated && role === "customer" ? (
                  <Dashboard onLogout={logout} role={role} userName={userName} user={user} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="*"
              element={
                isAuthenticated ? (
                  <NavigateToRoleDashboard />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
          </Routes>
        </NotificationProvider>
      </SettingsProvider>
    </ToastProvider>
  );
}

