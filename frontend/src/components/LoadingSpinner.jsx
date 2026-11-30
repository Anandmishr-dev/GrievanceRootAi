import React from "react";

export default function LoadingSpinner({ message, size = "lg" }) {
  const dim = size === "sm" ? "w-6 h-6" : "w-10 h-10";
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <div
        className={`${dim} border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin`}
      />
      {message && (
        <p className="text-sm text-slate-500 animate-pulse">{message}</p>
      )}
    </div>
  );
}
