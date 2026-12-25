import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { isWorkStatus, WORK_STATUSES, type WorkStatus } from "@/lib/tender-status";

type TenderPatch = { work_status?: WorkStatus; is_favorite?: boolean; note?: string };

// Изменение статуса, избранного и заметки тендера; после сохранения обновляются списки и совпадения.
export function useTenderUpdate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TenderPatch }) => {
      const { error } = await supabase.from("tenders").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tenders"] }),
        queryClient.invalidateQueries({ queryKey: ["matches"] }),
      ]),
    onError: () => toast.error("Не удалось сохранить изменения"),
  });
}

export function FavoriteButton({ id, favorite }: { id: string; favorite: boolean }) {
  const update = useTenderUpdate();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={favorite ? "Убрать из избранного" : "Добавить в избранное"}
      aria-pressed={favorite}
      disabled={update.isPending}
      onClick={() => update.mutate({ id, patch: { is_favorite: !favorite } })}
    >
      <Star className={favorite ? "fill-highlight text-highlight" : "text-muted-foreground"} />
    </Button>
  );
}

export function StatusSelect({ id, status, className }: { id: string; status: string; className?: string }) {
  const update = useTenderUpdate();
  return (
    <Select
      value={isWorkStatus(status) ? status : "new"}
      disabled={update.isPending}
      onValueChange={(value) => {
        if (isWorkStatus(value)) update.mutate({ id, patch: { work_status: value } });
      }}
    >
      <SelectTrigger className={className ?? "h-8 w-36"} aria-label="Статус работы">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {WORK_STATUSES.map((item) => (
          <SelectItem key={item.id} value={item.id}>
            {item.title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
