import React from "react";
import { getAdminUser } from "@/lib/utils/require-admin";
import { readEditorialState } from "@/lib/editorial/store";
import { listDraftPosts } from "@/lib/editorial/posts";
import AdminButtonsClient from "./admin-buttons-client";

export async function AdminButtons() {
  const user = await getAdminUser();
  if (!user) {
    return null;
  }

  let draftCount = 0;
  try {
    if (process.env.NODE_ENV === "production") {
      const editorialState = await readEditorialState();
      draftCount = editorialState.pendingDraftSlug ? 1 : 0;
    } else {
      draftCount = (await listDraftPosts()).length;
    }
  } catch (error) {
    console.error("Unable to load draft notification count.", error);
  }

  return <AdminButtonsClient draftCount={draftCount} />;
}

// import React from "react";
// import Link from "next/link";
// import { Button } from "@/components/ui/button";
// import { GearIcon, PlusIcon } from "@radix-ui/react-icons";
// import { isDevMode } from "@/lib/utils/is-dev-mode";

// export function AdminButtons() {
//   if (!isDevMode()) return null;

//   return (
//     <div className="items-center space-x-4 hidden md:flex">
//       <Link href="/post/create" title="Create post">
//         <Button variant="outline" size="icon">
//           <PlusIcon className="h-[18px] w-[18px]" />
//         </Button>
//       </Link>
//       <Link href="/admin" title="Administration">
//         <Button variant="outline" size="icon">
//           <GearIcon className="h-[18px] w-[18px]" />
//         </Button>
//       </Link>
//     </div>
//   );
// }
