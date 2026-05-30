-- CreateIndex
CREATE INDEX "Profile_fullName_trgm_idx" ON "Profile" USING GIN ("fullName" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "User_email_trgm_idx" ON "User" USING GIN ("email" gin_trgm_ops);
