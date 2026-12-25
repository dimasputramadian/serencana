begin;

-- An occurrence is written once, after its task, in the same transaction.
create trigger recurring_task_occurrence_signal
  after insert on public.recurring_task_occurrences
  for each row execute function public.signal_workspace();

commit;
