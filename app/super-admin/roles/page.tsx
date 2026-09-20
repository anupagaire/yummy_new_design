"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Save, ShieldCheck, Lock, Users, Plus, CheckSquare, Square } from "lucide-react";

interface PermissionItem {
  id: number;
  permission: string; // "app.codename"
  codename: string;
  name: string;
  app: string;
  model: string;
}

interface Role {
  id: number;
  name: string;
  description?: string;
  is_system_role?: boolean;
  permissions: PermissionItem[];
}

const SUPER_ADMIN_ROLE = "Super Admin";
const PERMISSIONS_ENDPOINT = "/api/v1/permissions/";

const unwrapList = (d: unknown): any[] => {
  if (Array.isArray(d)) return d as any[];
  const obj = d as { data?: unknown; results?: unknown } | null;
  if (obj && Array.isArray(obj.data)) return obj.data as any[];
  if (obj && Array.isArray(obj.results)) return obj.results as any[];
  return [];
};

// The permissions endpoint returns *grouped* data, not a flat list:
//   { success, message, data: [{ app, models: [{ model, permissions: [...] }] }] }
// Flatten it into a flat PermissionItem[] list (each permission item carries
// its id, codename, name and permission string). Falls back to treating the
// response as a flat list if it is not grouped.
const flattenPermissions = (d: unknown): PermissionItem[] => {
  const out: PermissionItem[] = [];
  for (const group of unwrapList(d)) {
    const app = (group as { app?: string })?.app;
    const models = (group as { models?: unknown })?.models;
    if (!Array.isArray(models)) continue;
    for (const m of models) {
      const model = (m as { model?: string })?.model;
      const perms = (m as { permissions?: unknown })?.permissions;
      if (!Array.isArray(perms)) continue;
      for (const p of perms) {
        const item = p as Partial<PermissionItem>;
        out.push({
          id: item.id as number,
          permission: item.permission ?? "",
          codename: item.codename ?? "",
          name: item.name ?? "",
          app: app ?? item.app ?? "",
          model: model ?? item.model ?? "",
        });
      }
    }
  }
  return out.length > 0 ? out : (unwrapList(d) as PermissionItem[]);
};

const parseErrorBody = (body: string, fallback: string): string => {
  let data: unknown = null;
  try {
    data = JSON.parse(body);
  } catch { /* non-JSON */ }
  const obj = data as { data?: unknown; detail?: unknown; message?: unknown; error?: unknown } | null;
  const inner = (obj && obj.data && typeof obj.data === "object" ? obj.data : obj) as
    | { detail?: unknown; message?: unknown; error?: unknown }
    | null;
  for (const key of ["detail", "message", "error"] as const) {
    const v = inner?.[key];
    if (typeof v === "string" && v.trim()) return v;
  }
  if (/<[a-z][\s\S]*>/i.test(body)) return fallback;
  return body.trim() || fallback;
};

interface AppGroup {
  app: string;
  models: { model: string; items: PermissionItem[] }[];
}

export default function RolesPermissionsPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [catalogCount, setCatalogCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // ── New role dialog ──
  const [newRoleOpen, setNewRoleOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [newRoleParentId, setNewRoleParentId] = useState<string>("");
  const [newRoleError, setNewRoleError] = useState("");
  const [showSelected, setShowSelected] = useState(falseestaurant-admin);

  const selectedRole = roles.find((r) => r.id === selectedId) ?? null;
  const isSuperAdminRole = selectedRole?.name === SUPER_ADMIN_ROLE;
  const isLocked = !selectedRole || isSuperAdminRole;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rolesRes = await apiFetch("/api/v1/roles/");
      if (!rolesRes.ok) throw new Error(`Failed to load roles (HTTP ${rolesRes.status}).`);
      const roleData = unwrapList(await rolesRes.json());

      // The permission catalog is returned grouped by app/model in a single
      // response (not paginated). Flatten it into a flat list; the loop also
      // tolerates a paginated flat response just in case.
      let perms: PermissionItem[] = [];
      let count: number | null = null;
      let nextUrl: string | null = PERMISSIONS_ENDPOINT + "?page_size=100";
      let pages = 0;
      while (nextUrl && pages < 100) {
        const res = await apiFetch(nextUrl);
        if (!res.ok) break;
        const body = await res.text();
        let d: Record<string, unknown> | null = null;
        try {
          d = body ? JSON.parse(body) : null;
        } catch { break; }
        perms = perms.concat(flattenPermissions(d));
        if (count == null && d && typeof d.count === "number") count = d.count;
        nextUrl = (d?.next as string | null) ?? null;
        if (nextUrl) {
          try {
            const u = new URL(nextUrl);
            nextUrl = u.pathname + u.search;
          } catch {
            // Relative next (e.g. "?page=2") — resolve against the endpoint.
            nextUrl = nextUrl.startsWith("?") ? `${PERMISSIONS_ENDPOINT}${nextUrl}` : nextUrl;
          }
        }
        pages += 1;
      }

      // Dedupe so checkbox keys stay unique. Rows without an id are kept
      // but rendered disabled below — the backend must return ids for
      // assignment to work.
      const seenKeys = new Set<string>();
      const uniquePerms: PermissionItem[] = [];
      for (const p of perms) {
        const key = p.id != null ? `id:${p.id}` : `${p.app}.${p.model}.${p.codename}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        uniquePerms.push(p);
      }
      perms = uniquePerms;

      setRoles(roleData);
      setPermissions(perms);
      setCatalogCount(count ?? perms.length);

      setSelectedId((prev) => {
        if (prev != null && roleData.some((r) => r.id === prev)) return prev;
        const firstEditable = roleData.find((r) => r.name !== SUPER_ADMIN_ROLE) ?? roleData[0];
        return firstEditable?.id ?? null;
      });
    } catch (err) {
      setStatusMsg({ type: "err", text: err instanceof Error ? err.message : "Failed to load roles." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Keep checkbox state in sync with the selected role.
  useEffect(() => {
    if (selectedRole) setChecked(new Set(selectedRole.permissions.map((p) => p.id)));
    else setChecked(new Set());
  }, [selectedId, roles]); // eslint-disable-line react-hooks/exhaustive-deps
const selectedPermissions = useMemo(() => {
  return permissions
    .filter((p) => p.id != null && checked.has(p.id))
    .sort((a, b) => {
      const ak = `${a.app}.${a.model}.${a.codename}`;
      const bk = `${b.app}.${b.model}.${b.codename}`;
      return ak.localeCompare(bk);
    });
}, [permissions, checked]);
  const grouped = useMemo<AppGroup[]>(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? permissions.filter(
          (p) =>
            p.codename.toLowerCase().includes(q) ||
            p.name.toLowerCase().includes(q) ||
            p.app.toLowerCase().includes(q) ||
            p.model.toLowerCase().includes(q) ||
            p.permission.toLowerCase().includes(q)
        )
      : permissions;

    const byApp = new Map<string, Map<string, PermissionItem[]>>();
    for (const p of filtered) {
      if (!byApp.has(p.app)) byApp.set(p.app, new Map());
      const byModel = byApp.get(p.app)!;
      if (!byModel.has(p.model)) byModel.set(p.model, []);
      byModel.get(p.model)!.push(p);
    }
    const out: AppGroup[] = [];
    for (const [app, models] of byApp) {
      out.push({
        app,
        models: [...models.entries()].map(([model, items]) => ({
          model,
          items: items.sort((a, b) => a.codename.localeCompare(b.codename)),
        })),
      });
    }
    return out.sort((a, b) => a.app.localeCompare(b.app));
  }, [permissions, search]);

  const selectedCount = checked.size;
  const dirty = useMemo(() => {
    if (!selectedRole) return false;
    const original = new Set(selectedRole.permissions.map((p) => p.id));
    return [...checked].some((id) => !original.has(id)) || [...original].some((id) => !checked.has(id));
  }, [checked, selectedRole]);

  // Stable, always-string key for a permission row — the backend may omit
  // `id` (older serializers), so fall back to a composite of known fields.
  const permKey = (p: PermissionItem) =>
    p.id != null ? `id:${p.id}` : `${p.app}.${p.model}.${p.codename}`;

  const catalogLimited =
    selectedRole != null &&
    selectedRole.permissions.some((p) => {
      const idMatch = p.id != null && permissions.some((c) => c.id != null && c.id === p.id);
      const permMatch =
        typeof p.permission === "string" && p.permission.length > 0 &&
        permissions.some((c) => c.permission === p.permission);
      return !idMatch && !permMatch;
    });
  const hasIdLessPermissions = permissions.some((p) => p.id == null);

  const toggle = (id: number) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleGroup = (ids: number[]) => {
    setChecked((prev) => {
      const next = new Set(prev);
      const allChecked = ids.every((id) => next.has(id));
      if (allChecked) ids.forEach((id) => next.delete(id));
      else ids.forEach((id) => next.add(id));
      return next;
    });
  };

  const save = async () => {
    const role = selectedRole;
    if (!role || isLocked) return;
    setSaving(true);
    setStatusMsg(null);

    const original = new Set(role.permissions.map((p) => p.id));
    const added = [...checked].filter((id) => !original.has(id));
    const removed = [...original].filter((id) => !checked.has(id));
    if (added.length === 0 && removed.length === 0) {
      setStatusMsg({ type: "ok", text: "No changes to save." });
      setSaving(false);
      return;
    }

    const systemOpts = { allow_system_role_edit: !!role.is_system_role };
    try {
      if (added.length > 0) {
        const res = await apiFetch(`/api/v1/roles/${role.id}/assign-permissions/`, {
          method: "POST",
          body: JSON.stringify({ permission_ids: added, replace: false, ...systemOpts }),
        });
        if (!res.ok) {
          throw new Error(parseErrorBody(await res.text(), `Failed to save permissions (HTTP ${res.status}).`));
        }
      }
      if (removed.length > 0) {
        const res = await apiFetch(`/api/v1/roles/${role.id}/remove-permissions/`, {
          method: "POST",
          body: JSON.stringify({ permission_ids: removed, ...systemOpts }),
        });
        if (!res.ok) {
          throw new Error(parseErrorBody(await res.text(), `Failed to save permissions (HTTP ${res.status}).`));
        }
      }
      setStatusMsg({ type: "ok", text: `Permissions updated for "${role.name}".` });
      await load();
    } catch (err) {
      setStatusMsg({ type: "err", text: err instanceof Error ? err.message : "Failed to save permissions." });
    } finally {
      setSaving(false);
    }
  };

  const createRole = async () => {
    const name = newRoleName.trim();
    if (!name) {
      setNewRoleError("Role name is required.");
      return;
    }
    setCreating(true);
    setNewRoleError("");
    try {
      const res = await apiFetch("/api/v1/roles/", {
        method: "POST",
        body: JSON.stringify({
          name,
          description: newRoleDesc.trim(),
          parent_role_id: newRoleParentId ? Number(newRoleParentId) : null,
          permission_ids: [],
        }),
      });
      const body = await res.text();
      if (!res.ok) {
        throw new Error(parseErrorBody(body, `Failed to create role (HTTP ${res.status}).`));
      }
      let newId: number | null = null;
      try {
        const d = JSON.parse(body);
        newId = d?.data?.id ?? d?.id ?? null;
      } catch { /* ignore */ }
      setNewRoleOpen(false);
      setNewRoleName("");
      setNewRoleDesc("");
      setNewRoleParentId("");
      setStatusMsg({ type: "ok", text: `Role "${name}" created. Select it to manage its permissions.` });
      await load();
      if (newId != null) setSelectedId(newId);
    } catch (err) {
      setNewRoleError(err instanceof Error ? err.message : "Failed to create role.");
    } finally {
      setCreating(false);
    }
  };  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" /> Roles &amp; Permissions
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Grant or revoke backend permissions per role. For example, table/QR management needs
            the <code className="text-xs">dinelocation</code> and{" "}
            <code className="text-xs">menutoken</code> permissions.
          </p>
        </div>
        <Button onClick={() => setNewRoleOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> New Role
        </Button>
      </div>

      {statusMsg && (
        <div
          className={`rounded-lg px-3 py-2 text-sm ${
            statusMsg.type === "ok"
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-[280px_1fr]">
        {/* ── Role list ── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4" /> Roles
            </CardTitle>
            <CardDescription>{roles.length} role(s)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : (
              roles.map((role) => (
                <button
                  key={role.id}
                  onClick={() => {
                    setSelectedId(role.id);
                    setStatusMsg(null);
                  }}
                  className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors ${
                    selectedId === role.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{role.name}</span>
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded-full ${
                        selectedId === role.id ? "bg-white/20" : "bg-muted"
                      }`}
                    >
                      {role.permissions.length}
                    </span>
                  </div>
                  {role.is_system_role && (
                    <div
                      className={`text-[11px] mt-0.5 ${
                        selectedId === role.id ? "text-primary-foreground/70" : "text-muted-foreground"
                      }`}
                    >
                      System role
                    </div>
                  )}
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* ── Permission editor ── */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  {selectedRole ? selectedRole.name : "Select a role"}
                </CardTitle>
                <CardDescription>
                  {isSuperAdminRole
                    ? "The Super Admin role holds every permission and is read-only here."
                    : selectedRole
                      ? `${selectedCount} permission${selectedCount === 1 ? "" : "s"} selected · catalog: ${catalogCount}`
                      : "Choose a role on the left to edit its permissions."}
                </CardDescription>
              </div>
              {!isLocked && (
                <>
                <Button onClick={save} disabled={saving || !dirty} size="sm">
                  <Save className="mr-2 h-4 w-4" />
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
                {selectedPermissions.length > 0 && (
  <div className="rounded-lg border bg-muted/30">
    <button
      type="button"
      onClick={() => setShowSelected((v) => !v)}
      className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium"
    >
      <span className="flex items-center gap-2">
        <CheckSquare className="h-4 w-4 text-primary" />
        Selected ({selectedPermissions.length})
      </span>
      <span className="text-xs text-muted-foreground">
        {showSelected ? "Hide" : "Show"}
      </span>
    </button>

    {showSelected && (
      <div className="px-3 pb-3 flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
        {selectedPermissions.map((p) => (
          <span
            key={permKey(p)}
            className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border bg-background hover:border-destructive/50 group"
            title={`${p.app}.${p.model} — ${p.name}`}
          >
            <code className="font-medium">{p.codename}</code>
            <span className="text-muted-foreground">
              ({p.app}.{p.model})
            </span>
            <button
              type="button"
              onClick={() => p.id != null && toggle(p.id)}
              className="ml-0.5 rounded hover:bg-destructive/10 hover:text-destructive p-0.5"
              aria-label={`Remove ${p.codename}`}
            >
              ×
            </button>
          </span>
        ))}
      </div>
    )}
  </div>
)}
                </>
              )}
            </div>
            {!isLocked && (
              <>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search permissions (e.g. dinelocation, menutoken, order)..."
                    className="pl-8"
                  />
                </div>
                {catalogLimited && (
                  <p className="text-xs text-amber-600">
                    This role has permissions not shown here — the catalog only lists permissions
                    you can assign.
                  </p>
                )}
                {hasIdLessPermissions && (
                  <p className="text-xs text-amber-600">
                    Some permissions have no id and are disabled — update the backend so
                    PermissionSerializer returns the <code>id</code> field.
                  </p>
                )}
              </>
            )}
          </CardHeader>
          <CardContent>
            {isLocked ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
                <Lock className="h-8 w-8 mb-2" />
                <p className="text-sm">
                  {isSuperAdminRole
                    ? "Super Admin automatically has all permissions and cannot be edited here."
                    : "Select a role from the list to manage its permissions."}
                </p>
              </div>
            ) : grouped.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                {permissions.length === 0
                  ? "No permissions available to assign."
                  : `No permissions match "${search}".`}
              </p>
            ) : (
              <div className="max-h-[65vh] overflow-y-auto pr-1 space-y-5">
                {grouped.map(({ app, models }) => (
                  <div key={app} className="border-b border-border/60 pb-4 last:border-b-0 last:pb-0">
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                      {app}
                    </div>
                    {models.map(({ model, items }) => {
                      const toggleable = items.filter((p) => p.id != null);
                      const modelAllChecked =
                        toggleable.length > 0 && toggleable.every((p) => checked.has(p.id));
                      return (
                        <div key={`${app}.${model}`} className="mb-3">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-sm font-medium">{model}</span>
                            <Badge variant="outline" className="align-middle">
                              {items.length}
                            </Badge>
                            <button
                              onClick={() => toggleGroup(toggleable.map((p) => p.id))}
                              disabled={toggleable.length === 0}
                              className="text-[11px] text-primary flex items-center gap-1 hover:underline disabled:opacity-40"
                            >
                              {modelAllChecked ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3" />}
                              {modelAllChecked ? "Clear" : "Select all"}
                            </button>
                          </div>
                          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                            {items.map((p) => {
                              const hasId = p.id != null;
                              return (
                                <label
                                  key={permKey(p)}
                                  className="flex items-start gap-2.5 rounded-lg border border-transparent px-2.5 py-2 hover:border-border hover:bg-muted cursor-pointer"
                                  title={hasId ? p.name : `${p.permission} (no id — not assignable)`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={hasId && checked.has(p.id)}
                                    onChange={() => hasId && toggle(p.id)}
                                    disabled={!hasId}
                                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-primary disabled:opacity-40"
                                  />
                                  <span className="min-w-0">
                                    <code className="text-xs font-medium">{p.codename}</code>
                                    <span className="block text-xs text-muted-foreground leading-snug break-words">
                                      {p.name}
                                    </span>
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── New Role dialog ── */}
      <Dialog open={newRoleOpen} onOpenChange={setNewRoleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create new role</DialogTitle>
            <DialogDescription>
              Give the role a name; permissions can be assigned after creation.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-sm font-medium">Name *</label>
              <Input
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                placeholder="e.g. Kitchen Manager"
                maxLength={150}
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={newRoleDesc}
                onChange={(e) => setNewRoleDesc(e.target.value)}
                placeholder="What is this role for?"
                rows={2}
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Parent role</label>
              <Select value={newRoleParentId} onValueChange={setNewRoleParentId}>
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {newRoleError && <p className="text-sm text-red-600">{newRoleError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewRoleOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button onClick={createRole} disabled={creating}>
              {creating ? "Creating..." : "Create Role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
