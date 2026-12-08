import { Module, Global } from '@nestjs/common';
import { S3StorageService } from './s3-storage.service';
import { StorageAccessService } from './storage-access.service';
import { StorageController } from './storage.controller';

@Global()
@Module({
  controllers: [StorageController],
  providers: [S3StorageService, StorageAccessService],
  exports: [S3StorageService, StorageAccessService],
})
export class StorageModule {}
