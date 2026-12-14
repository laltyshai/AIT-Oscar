use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("event_config", |table| {
            table.id();
            table.timestamp("nominate_opens_at");
            table.timestamp("nominate_closes_at");
            table.timestamp("vote_opens_at");
            table.timestamp("vote_closes_at");
            table.timestamp("reveal_at");
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("categories", |table| {
            table.id();
            table.string("title");
            table.text("description").default("");
            table.integer("position").default(0);
            table.string("nominee_type").default("student");
            table.json("shortlist").default("[]");
            table.boolean("archived").default(false);
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("people", |table| {
            table.id();
            table.string("first_name");
            table.string("last_name").default("");
            table.integer("year").nullable();
            table.string("role").default("student");
            table.string("key").index();
            table.string("status").default("pending");
            table.big_integer("merged_into").nullable();
            table.string("created_by").default("").index();
            table.big_integer("origin_category_id").nullable();
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("nominations", |table| {
            table.id();
            table.foreign_id("category_id").constrained().cascade_on_delete();
            table.string("voter_id");
            table.foreign_id("person_id").constrained().cascade_on_delete();
            table.timestamps();

            table.unique(["category_id", "voter_id"]);
        })
        .await?;

    tx.schema()
        .create("votes", |table| {
            table.id();
            table.foreign_id("category_id").constrained().cascade_on_delete();
            table.string("voter_id");
            table.foreign_id("person_id").constrained().cascade_on_delete();
            table.timestamps();

            table.unique(["category_id", "voter_id"]);
        })
        .await?;

    tx.schema()
        .create("published_results", |table| {
            table.id();
            table.json("payload");
            table.timestamps();
        })
        .await
}
