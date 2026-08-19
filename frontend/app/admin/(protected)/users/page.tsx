"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Edit, Loader2, Plus, Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getApiErrorMessage } from "@/lib/api-error";
import * as userService from "@/services/user.service";
import type { CreateUserPayload, UpdateUserPayload, User } from "@/types/user";

interface FormState {
  email: string;
  password: string;
  name: string;
  phone: string;
  dateOfBirth: string;
}

const emptyForm: FormState = {
  email: "",
  password: "",
  name: "",
  phone: "",
  dateOfBirth: "",
};

export default function UsersManagementPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<FormState>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Hệ thống chỉ dự định có 1 admin duy nhất — tab này chỉ để quản lý user thường.
  const regularUsers = users.filter((user) => user.role !== "admin");

  const fetchUsers = async () => {
    setIsLoading(true);

    try {
      const data = await userService.getUsers();
      setUsers(data);
      setError(null);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || "Cannot load users");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      void fetchUsers();
    });
  }, []);

  const handleOpenAdd = () => {
    setEditingUser(null);
    setFormData(emptyForm);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    const formattedDate = user.dateOfBirth
      ? new Date(user.dateOfBirth).toISOString().split("T")[0]
      : "";

    setFormData({
      email: user.email,
      password: "",
      name: user.name || "",
      phone: user.phone || "",
      dateOfBirth: formattedDate,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    try {
      const dateOfBirth = formData.dateOfBirth
        ? new Date(formData.dateOfBirth).toISOString()
        : formData.dateOfBirth;

      if (editingUser) {
        const payload: UpdateUserPayload = {
          name: formData.name,
          phone: formData.phone,
          dateOfBirth,
        };
        await userService.updateUser(editingUser.id, payload);
      } else {
        const payload: CreateUserPayload = {
          ...formData,
          dateOfBirth,
        };
        await userService.createUser(payload);
      }

      setIsModalOpen(false);
      await fetchUsers();
    } catch (err: unknown) {
      setFormError(getApiErrorMessage(err) || "Action failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;

    setIsDeleting(true);

    try {
      await userService.deleteUser(deletingUser.id);
      setDeletingUser(null);
      await fetchUsers();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || "Delete failed");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">User Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage regular account profile data.
          </p>
        </div>
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogTrigger render={<Button onClick={handleOpenAdd} />}>
            <Plus className="mr-2 size-4" /> Add user
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingUser ? "Edit user" : "Add new user"}
              </DialogTitle>
              <DialogDescription>
                {editingUser
                  ? "Update profile fields. Role, email, and password are not changed here."
                  : "Create a regular user account. Role is assigned by the server."}
              </DialogDescription>
            </DialogHeader>

            <form
              id="user-form"
              onSubmit={handleSubmitForm}
              className="space-y-4"
            >
              {formError && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                  <AlertCircle className="size-4 shrink-0" />
                  <p>{formError}</p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">
                  Email{" "}
                  {editingUser && (
                    <span className="text-xs text-muted-foreground font-normal">
                      (không thể thay đổi)
                    </span>
                  )}
                </Label>
                <Input
                  id="email"
                  type="email"
                  required
                  disabled={!!editingUser}
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="admin@legal.com"
                />
              </div>

              {!editingUser && (
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    required
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    placeholder="Enter password"
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="name">Display name</Label>
                <Input
                  id="name"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="Nguyen Duc Hung"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="0912345678"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dateOfBirth">Birth date</Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    required
                    value={formData.dateOfBirth}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        dateOfBirth: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
            </form>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" form="user-form" disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                )}
                {editingUser ? "Update" : "Save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" /> {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center">
                  <Loader2 className="mx-auto mb-2 size-6 animate-spin text-primary" />
                  Loading users...
                </TableCell>
              </TableRow>
            ) : regularUsers.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-12 text-center text-muted-foreground"
                >
                  No users yet.
                </TableCell>
              </TableRow>
            ) : (
              regularUsers.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="text-muted-foreground">
                    #{user.id}
                  </TableCell>
                  <TableCell className="font-medium">{user.email}</TableCell>
                  <TableCell>{user.name || "-"}</TableCell>
                  <TableCell>{user.phone || "-"}</TableCell>
                  <TableCell>
                    <Badge
                      variant={user.role === "admin" ? "default" : "secondary"}
                    >
                      {user.role || "user"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-primary hover:bg-primary/10"
                      onClick={() => handleOpenEdit(user)}
                    >
                      <Edit className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="ml-1 text-destructive hover:bg-destructive/10"
                      onClick={() => setDeletingUser(user)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog
        open={!!deletingUser}
        onOpenChange={(open) => !open && setDeletingUser(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove <strong>{deletingUser?.email}</strong>. This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isDeleting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
