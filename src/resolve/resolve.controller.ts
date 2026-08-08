import { Body, Controller, Ip, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ResolveService } from './resolve.service';
import { ResolveRequestDto, ResolveResponseDto } from './dto/resolve.dto';

@ApiTags('resolve')
@Controller({ path: 'resolve', version: '1' })
export class ResolveController {
  constructor(private readonly resolveService: ResolveService) {}

  @Post()
  @ApiOperation({
    summary: 'Resolve a device to its tenant backend',
    description:
      'Runs before login. Any failure returns the same generic 401 so the caller cannot probe ' +
      'which of client code / device code / secret was wrong.',
  })
  @ApiResponse({ status: 201, type: ResolveResponseDto })
  @ApiResponse({ status: 401, description: 'Device could not be verified' })
  resolve(@Body() dto: ResolveRequestDto, @Ip() ip: string) {
    return this.resolveService.resolve(dto, ip);
  }
}
