# Architecture
- Dashboard list queries include server-side date bounds in their cache keys; calendar and goal periods are included separately so filtering never truncates their results.
- Load complete financial history only for comparison or an explicit all-time filter; fetch minimal recent operation fields for daily streaks and paginate outcome streaks on demand to avoid full-history reads during normal navigation.
- Verify dashboard flows with intercepted Cloud responses, never with writes to production, because preview and published app share the database.