"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GearIcon, PlusIcon } from "@radix-ui/react-icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function AdminButtonsClient({
  draftCount = 0,
}: {
  draftCount?: number;
}) {
  return (
    <div className="items-center space-x-4 hidden md:flex">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon">
            <PlusIcon className="h-[18px] w-[18px]" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem asChild>
            <Link href="/post/create">Create Post</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/page/create">Create Page</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Link
        href="/admin"
        title={
          draftCount > 0
            ? `${draftCount} draft${draftCount === 1 ? "" : "s"} waiting for review`
            : "Administration"
        }
      >
        <Button variant="outline" size="icon" className="relative">
          <GearIcon className="h-[18px] w-[18px]" />
          {draftCount > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {draftCount}
            </span>
          ) : null}
        </Button>
      </Link>
    </div>
  );
}
