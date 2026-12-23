/* src/pages/AnimePage.tsx — one title's page, at /anime/:id or /manga/:id */
import { useParams } from "react-router";
import { AnimeFeed } from "../components/AnimeFeed";

export const AnimePage = () => {
  const { id: animeId } = useParams<{ id: string }>();

  if (!animeId) {
    return <div>We could not find the title you were looking for.</div>;
  }

  return (
    <div className="w-full">
      <AnimeFeed animeId={animeId} />
    </div>
  );
};
