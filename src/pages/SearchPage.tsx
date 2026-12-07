/* src/pages/SearchPage.tsx */
import { Navigate, useLocation } from "react-router";
import { SearchCatalog } from "../components/SearchCatalog";

export const SearchPage = () => <SearchCatalog />;

/** /anime was the catalog's old home: keep old links and bookmarks working,
 * query string (`?q=`, `?genre=`, `?page=`) included. */
export const LegacyAnimeListRedirect = () => {
  const { search } = useLocation();
  return <Navigate to={{ pathname: "/search", search }} replace />;
};
