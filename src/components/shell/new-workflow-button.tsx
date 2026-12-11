"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

export function NewWorkflowButton({
  className,
  label = "New workflow",
}: {
  className?: string;
  label?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function create() {
    if (pending) return;
    setPending(true);
    try {
      const response = await fetch("/api/workflows", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
      };
      if (!response.ok || !data.id) {
        throw new Error(data.error ?? "Could not create the workflow");
      }
      router.push(`/workflows/${data.id}`);
    } catch (error) {
      toast.error(
        "Could not create a workflow",
        error instanceof Error ? error.message : undefined,
      );
      setPending(false);
    }
  }

  return (
    <Button
      onClick={create}
      loading={pending}
      className={className}
      variant="primary"
      size="sm"
    >
      {pending ? null : <Plus className="h-4 w-4" />}
      {label}
    </Button>
  );
}
