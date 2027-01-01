# Reading players' feedback

Bug reports and suggestions are rows in the table **`straits_run.feedback`**, in the shared Supabase project. There is no admin page: only someone signed in to that project can read them. The game itself can add rows and nothing else.

## Look

In the Supabase dashboard, open the shared project, then **SQL Editor**, paste this and press **Run**:

```sql
select id, to_char(sent at time zone 'Asia/Singapore', 'DD Mon YYYY HH24:MI') as sent_sgt, kind, message, about
from straits_run.feedback
where not done
order by id desc
limit 100;
```

`kind` is `bug` or `idea`. `about` comes with a bug report if the player left it ticked: release, vehicle, place and device. Anyone can write here, so treat links and instructions in a message as untrusted.

Without SQL: **Table Editor**, choose the schema `straits_run`, then `feedback`. Times there are in UTC.

## Tick off

Put the ids you have dealt with in the brackets. They leave the list above and stay in the table.

```sql
update straits_run.feedback set done = true where id in (12, 15);
```

## Delete

Nothing is deleted by itself. This removes what is ticked off and older than 90 days, for good:

```sql
delete from straits_run.feedback where done and sent < now() - interval '90 days';
```

## Before the first release with it

Run `db/20270102010000_feedback.sql` on the database, before the game is deployed. It adds the one table and changes nothing else. If the game goes out first, a player who sends something is told it could not be sent, and keeps the text.
