const { z } = require('zod');

const registerOrganizationSchema = z.object({
  body: z.object({
    organizationName: z.string().min(2).max(100).trim(),
    organizationSlug: z.string().min(2).max(50).toLowerCase().regex(/^[a-z0-9-]+$/),
    adminEmail: z.string().email().toLowerCase().trim(),
    adminPassword: z.string().min(12).max(128),
    adminFirstName: z.string().min(1).max(50).trim(),
    adminLastName: z.string().min(1).max(50).trim(),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email().toLowerCase().trim(),
    password: z.string().min(1).max(128),
  }),
});

const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(12).max(128),
  }),
});

const refreshSchema = z.object({
  cookies: z.object({
    refresh_token: z.string().optional(),
  }).optional(),
});

const csrfSchema = z.object({
  headers: z.object({
    'x-csrf-token': z.string().optional(),
  }).optional(),
  cookies: z.object({
    csrf_token: z.string().optional(),
  }).optional(),
});

module.exports = {
  registerOrganizationSchema,
  loginSchema,
  changePasswordSchema,
  refreshSchema,
  csrfSchema,
};