package com.luma.search.biz;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
@MapperScan("com.luma.search.biz.domain.mapper")
public class LumaSearchBizApplication {

    public static void main(String[] args) {
        SpringApplication.run(LumaSearchBizApplication.class, args);
    }

}
