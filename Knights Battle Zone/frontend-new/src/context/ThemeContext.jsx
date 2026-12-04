import { createContext, useContext, useEffect } from "react";

const ThemeContext = createContext();

/**
 * Strict Light-Only Theme Provider.
 * Preserves context signature (`theme`, `isNight`, `isDay`, `toggleTheme`)
 * for backward compatibility while enforcing the crisp light-only SaaS theme.
 */
export const ThemeProvider = ({ children }) => {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark", "light-mode");
    root.setAttribute("data-theme", "light");
    try {
      localStorage.setItem("knightzone_theme", "light");
    } catch {
      // ignore storage restrictions
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: "light",
        setTheme: () => {},
        toggleTheme: () => {},
        isNight: false,
        isDay: true,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};

export default ThemeContext;
