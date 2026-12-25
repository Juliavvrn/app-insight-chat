ALTER POLICY "Свои сохранённые поиски: чтение" ON public.saved_searches USING ((select auth.uid()) = user_id);
ALTER POLICY "Свои сохранённые поиски: создание" ON public.saved_searches WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Свои сохранённые поиски: изменение" ON public.saved_searches USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Свои сохранённые поиски: удаление" ON public.saved_searches USING ((select auth.uid()) = user_id);