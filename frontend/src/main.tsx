// Import React DOM client for rendering
import { createRoot } from "react-dom/client";

// Import main App component
import App from "./App.tsx";

// Import global CSS styles
import "./index.css";
import { ThemeProvider } from "./components/ThemeProvider";

// Create root element and render the App component
// The '!' asserts that getElementById will not return null
createRoot(document.getElementById("root")!).render(
  <ThemeProvider defaultTheme="dark" storageKey="vnr-ui-theme">
    <App />
  </ThemeProvider>
);

// Unregister service workers to prevent aggressive caching issues in Capacitor/Android
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (let registration of registrations) {
      registration.unregister();
      console.log('ServiceWorker unregistered.');
    }
  });
}
