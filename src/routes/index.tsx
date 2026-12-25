import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import LandingPage from "@/components/landing-page";
import landingCss from "@/components/landing.css?url";
import { supabase } from "@/integrations/supabase/client";

const TITLE = "Клиентендер — поиск тендеров и закупок ваших клиентов";
const DESCRIPTION =
  "Ищите тендеры по площадкам и ключевым словам своей отрасли, выгружайте их в Excel и сразу видьте закупки, которые объявили ваши действующие клиенты.";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [
      { rel: "stylesheet", href: landingCss },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" },
    ],
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setSignedIn(Boolean(session));
      if (event === "SIGNED_IN") void navigate({ to: "/tenders" });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  return <LandingPage signedIn={signedIn} />;
}
