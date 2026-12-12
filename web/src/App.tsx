import { useEffect, useState } from "react";
import { getSession, signOut, type Session } from "./auth";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Tool from "./pages/Tool";
import { navigate, usePath } from "./router";

// Routes: "/" marketing landing, "/login" demo sign-in, "/app" the pricing tool (hash tabs inside).
export default function App() {
  const path = usePath().replace(/\/+$/, "") || "/";
  const [session, setSession] = useState<Session | null>(getSession);

  const isApp = path === "/app";
  const isLogin = path === "/login";

  useEffect(() => {
    if (isApp && !session) navigate("/login", { replace: true });
    else if (isLogin && session) navigate("/app#price", { replace: true });
    else if (!isApp && !isLogin && path !== "/") navigate("/", { replace: true });
  }, [isApp, isLogin, path, session]);

  if (isApp) {
    if (!session) return null;
    return (
      <Tool
        session={session}
        onSignOut={() => {
          signOut();
          setSession(null);
          navigate("/");
        }}
      />
    );
  }
  if (isLogin) return <Login onSignedIn={setSession} />;
  return <Landing signedIn={!!session} />;
}
