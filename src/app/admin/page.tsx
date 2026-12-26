import { DataTable } from "./data-table";
import { isDevMode } from "@/lib/utils/is-dev-mode";
import CachePostsButton from "@/components/admin/cache-posts-button";
import OpenCategoriesInCursor from "./open-categories-in-cursor";
import OpenAuthorsInCursor from "./open-authors-in-cursor";
import { DataTableComments } from "./data-table-comments";
import { getUnapprovedComments } from "./actions";
import RepoBehindAlert from "@/components/dev/repo-behind-alert";
import EditorialPanel from "@/components/admin/editorial-panel";
import DraftList from "@/components/admin/draft-list";

export default async function Administration() {
  const comments = await getUnapprovedComments();
  const showLocalTools = isDevMode();

  return (
    <div className="w-full px-6">
      <RepoBehindAlert />
      {showLocalTools ? (
        <>
          <div className="text-xl font-bold">Manage Settings</div>
          <div className="flex flex-col gap-4 pt-2">
            <OpenCategoriesInCursor />
            <OpenAuthorsInCursor />
          </div>
          <div className="py-6">
            <hr />
          </div>
        </>
      ) : null}
      <div className="text-xl font-bold">Manage Posts</div>
      <div className="flex flex-col gap-2 pt-2">
        <EditorialPanel />
        <DraftList />
        <CachePostsButton />
      </div>
      <DataTable />
      <div className="py-6">
        <hr />
      </div>
      <div className="text-xl font-bold">Manage Comments</div>
      <DataTableComments comments={comments} />
    </div>
  );
}
