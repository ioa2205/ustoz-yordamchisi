import {
  bool,
  createdAt,
  enumValue,
  id,
  integer,
  optionalString,
  requiredString,
  simpleTask,
  updatedAt,
} from "./helpers.js";

export const communityTasks = [
  simpleTask({
    key: "communities",
    sourceTable: "communities",
    targetTable: "Community",
    dependsOn: ["users"],
    map: (row) => ({
      id: id(row),
      slug: requiredString(row, "slug"),
      name: requiredString(row, "name"),
      description: optionalString(row, "description"),
      isPrivate: bool(row, false, "is_private"),
      accessCode: optionalString(row, "access_code"),
      createdAt: createdAt(row),
      updatedAt: updatedAt(row),
    }),
  }),
  simpleTask({
    key: "community-memberships",
    sourceTable: "community_memberships",
    targetTable: "CommunityMembership",
    dependsOn: ["communities", "users"],
    map: (row) => ({
      id: id(row),
      communityId: requiredString(row, "community_id"),
      userId: requiredString(row, "user_id"),
      role: optionalString(row, "role") ?? "member",
      joinedAt: createdAt(row),
    }),
  }),
  simpleTask({
    key: "community-posts",
    sourceTable: "community_posts",
    targetTable: "CommunityPost",
    dependsOn: ["communities", "users"],
    map: (row) => ({
      id: id(row),
      communityId: requiredString(row, "community_id"),
      authorId: requiredString(row, "author_id", "user_id"),
      title: requiredString(row, "title"),
      body: requiredString(row, "body", "content"),
      status: enumValue(row, "PUBLISHED", ["status"]),
      voteScore: integer(row, 0, "vote_score"),
      createdAt: createdAt(row),
      updatedAt: updatedAt(row),
    }),
  }),
  simpleTask({
    key: "post-votes",
    sourceTable: "post_votes",
    targetTable: "PostVote",
    dependsOn: ["community-posts", "users"],
    conflictColumns: ["postId", "userId"],
    sourceId: (row) =>
      `${requiredString(row, "post_id")}:${requiredString(row, "user_id")}`,
    loadBatch: (legacy, afterId, limit) =>
      legacy.query(
        `SELECT * FROM post_votes
         WHERE ($1::text IS NULL OR post_id::text || ':' || user_id::text > $1)
         ORDER BY post_id::text || ':' || user_id::text
         LIMIT $2`,
        [afterId ?? null, limit],
      ),
    map: (row) => ({
      postId: requiredString(row, "post_id"),
      userId: requiredString(row, "user_id"),
      vote: enumValue(row, "UP", ["vote", "vote_type", "type"]),
      createdAt: createdAt(row),
    }),
  }),
  simpleTask({
    key: "community-comments",
    sourceTable: "community_comments",
    targetTable: "CommunityComment",
    dependsOn: ["community-posts", "users"],
    map: (row) => ({
      id: id(row),
      postId: requiredString(row, "post_id"),
      authorId: requiredString(row, "author_id", "user_id"),
      body: requiredString(row, "body", "content"),
      parentId: optionalString(row, "parent_id"),
      createdAt: createdAt(row),
      updatedAt: updatedAt(row),
    }),
  }),
  simpleTask({
    key: "saved-posts",
    sourceTable: "saved_posts",
    targetTable: "SavedPost",
    dependsOn: ["community-posts", "users"],
    conflictColumns: ["postId", "userId"],
    sourceId: (row) =>
      `${requiredString(row, "post_id")}:${requiredString(row, "user_id")}`,
    loadBatch: (legacy, afterId, limit) =>
      legacy.query(
        `SELECT * FROM saved_posts
         WHERE ($1::text IS NULL OR post_id::text || ':' || user_id::text > $1)
         ORDER BY post_id::text || ':' || user_id::text
         LIMIT $2`,
        [afterId ?? null, limit],
      ),
    map: (row) => ({
      postId: requiredString(row, "post_id"),
      userId: requiredString(row, "user_id"),
      createdAt: createdAt(row),
    }),
  }),
];
