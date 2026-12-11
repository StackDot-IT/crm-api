-- CreateTable for AiConversation
CREATE TABLE "ai_conversations" (
  "id" TEXT NOT NULL,
  "user_id" INTEGER NOT NULL,
  "company_id" INTEGER NOT NULL,
  "branch_id" INTEGER,
  "title" TEXT NOT NULL DEFAULT 'New Conversation',
  "message_count" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable for AiMessage
CREATE TABLE "ai_messages" (
  "id" TEXT NOT NULL,
  "conversation_id" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "tokens" INTEGER NOT NULL DEFAULT 0,
  "rag_context" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable for AiActionLog
CREATE TABLE "ai_action_logs" (
  "id" TEXT NOT NULL,
  "user_id" INTEGER NOT NULL,
  "company_id" INTEGER NOT NULL,
  "action_type" TEXT NOT NULL,
  "action_data" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'COMPLETED',
  "result" TEXT,
  "error" TEXT,
  "executed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ai_action_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable for AiUsageStats
CREATE TABLE "ai_usage_stats" (
  "id" TEXT NOT NULL,
  "user_id" INTEGER,
  "company_id" INTEGER NOT NULL,
  "branch_id" INTEGER,
  "total_messages" INTEGER NOT NULL DEFAULT 0,
  "total_tokens" INTEGER NOT NULL DEFAULT 0,
  "total_actions" INTEGER NOT NULL DEFAULT 0,
  "date" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ai_usage_stats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_conversations_user_id_idx" ON "ai_conversations"("user_id");
CREATE INDEX "ai_conversations_company_id_idx" ON "ai_conversations"("company_id");
CREATE INDEX "ai_conversations_branch_id_idx" ON "ai_conversations"("branch_id");
CREATE INDEX "ai_conversations_updated_at_idx" ON "ai_conversations"("updated_at");

-- CreateIndex
CREATE INDEX "ai_messages_conversation_id_idx" ON "ai_messages"("conversation_id");
CREATE INDEX "ai_messages_created_at_idx" ON "ai_messages"("created_at");

-- CreateIndex
CREATE INDEX "ai_action_logs_user_id_idx" ON "ai_action_logs"("user_id");
CREATE INDEX "ai_action_logs_company_id_idx" ON "ai_action_logs"("company_id");
CREATE INDEX "ai_action_logs_action_type_idx" ON "ai_action_logs"("action_type");
CREATE INDEX "ai_action_logs_executed_at_idx" ON "ai_action_logs"("executed_at");

-- CreateIndex
CREATE UNIQUE INDEX "ai_usage_stats_user_id_company_id_date_key" ON "ai_usage_stats"("user_id", "company_id", "date");
CREATE INDEX "ai_usage_stats_company_id_idx" ON "ai_usage_stats"("company_id");
CREATE INDEX "ai_usage_stats_date_idx" ON "ai_usage_stats"("date");

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_user_id_fkey" 
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_company_id_fkey" 
  FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_branch_id_fkey" 
  FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_fkey" 
  FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ai_action_logs" ADD CONSTRAINT "ai_action_logs_user_id_fkey" 
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ai_action_logs" ADD CONSTRAINT "ai_action_logs_company_id_fkey" 
  FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ai_usage_stats" ADD CONSTRAINT "ai_usage_stats_user_id_fkey" 
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ai_usage_stats" ADD CONSTRAINT "ai_usage_stats_company_id_fkey" 
  FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ai_usage_stats" ADD CONSTRAINT "ai_usage_stats_branch_id_fkey" 
  FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
