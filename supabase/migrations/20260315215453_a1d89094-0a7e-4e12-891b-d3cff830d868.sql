
INSERT INTO public.profiles (id, email, full_name)
VALUES ('9c146ff9-9e6f-4c89-80cf-72c2bed8cafe', 'admin@novaera.com', 'Admin')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
VALUES ('9c146ff9-9e6f-4c89-80cf-72c2bed8cafe', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;
