import { createUploadthing, type FileRouter } from "uploadthing/next";

const f = createUploadthing();

export const ourFileRouter = {
  mriUploader: f({ image: { maxFileSize: "8MB", maxFileCount: 1 } }).onUploadComplete(
    ({ file }) => {
      return { url: file.ufsUrl };
    },
  ),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
